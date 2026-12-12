// Pure, offline summaries. None of these functions changes the stored match.
const SIDES = new Set(['home', 'away']);
const EKS_GROUPS = new Set(['blue', 'black', 'white', 'yellow']);
const helsinkiDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit',
});

const text = value => typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/gu, ' ') : '';
const nameKey = value => text(value).toLocaleLowerCase('fi');
const otherSide = side => side === 'home' ? 'away' : 'home';

function number(value) {
  if (value === null || value === undefined || value === '') return '';
  const raw = String(value).trim();
  return /^\d+$/.test(raw) && Number(raw) <= 99 ? String(Number(raw)) : '';
}

function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Prefer a deliberately selected calendar day; otherwise convert the saved instant. */
export function matchDay(game) {
  if (validDay(game?.matchDay)) return game.matchDay;
  const raw = game?.date;
  if (validDay(raw)) return raw;
  // A timezone-less clock reading cannot be converted without guessing its zone.
  if (typeof raw !== 'string' || !/[Tt].*(?:[Zz]|[+-]\d{2}:?\d{2})$/.test(raw)) return '';
  if (!validDay(raw.slice(0, 10))) return '';
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = Object.fromEntries(helsinkiDay.formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function canonicalValue(value) {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalValue(value[key])]));
}

function matchPayload(game) {
  const data = Object.fromEntries(Object.entries(game).filter(([key]) => !['id', 'originalId', 'archive'].includes(key)));
  if (Array.isArray(data.events)) {
    data.events = data.events.map(event => event && typeof event === 'object' ? Object.fromEntries(
      Object.entries(event).filter(([key]) => key !== 'id' && key !== 'originalId'),
    ) : event);
  }
  return JSON.stringify(canonicalValue(data));
}

/** Restore gives colliding IDs fresh IDs. Only identical payloads may be collapsed. */
function distinctMatches(items, gameOf = item => item) {
  const seenIds = new Set();
  const seenObjects = new WeakSet();
  const unique = items.filter(item => {
    const game = gameOf(item);
    const id = text(game.id);
    if (id ? seenIds.has(id) : seenObjects.has(game)) return false;
    if (id) seenIds.add(id);
    seenObjects.add(game);
    return true;
  });
  const parents = new Map();
  function family(id) {
    if (!parents.has(id)) parents.set(id, id);
    if (parents.get(id) !== id) parents.set(id, family(parents.get(id)));
    return parents.get(id);
  }
  for (const item of unique) {
    const game = gameOf(item), id = text(game.id), original = text(game.originalId);
    if (id && original) parents.set(family(id), family(original));
  }
  const familySizes = new Map();
  function familyKey(game) { const id = text(game.id); return id ? family(id) : game; }
  for (const item of unique) {
    const key = familyKey(gameOf(item));
    familySizes.set(key, (familySizes.get(key) || 0) + 1);
  }
  const payloads = new Map();
  const result = [];
  let duplicateMatches = 0;
  for (const item of unique) {
    const game = gameOf(item), key = familyKey(game);
    // Ordinary archives have unique IDs: do not serialize every event on render.
    if (familySizes.get(key) === 1) { result.push(item); continue; }
    if (!payloads.has(key)) payloads.set(key, new Set());
    const familyPayloads = payloads.get(key);
    const payload = matchPayload(game);
    if (familyPayloads.has(payload)) continue;
    if (familyPayloads.size) duplicateMatches += 1;
    familyPayloads.add(payload);
    result.push(item);
  }
  return { items: result, duplicateMatches };
}

/** The current version of a match wins over an archived duplicate. */
export function dayGroups(state) {
  const groups = new Map();
  const matches = [];
  const objects = new WeakSet();
  function add(game) {
    if (!game || typeof game !== 'object' || objects.has(game)) return;
    objects.add(game);
    matches.push(game);
    // Older backups may contain an archive nested inside an archived match.
    for (const archived of Array.isArray(game.archive) ? game.archive : []) add(archived);
  }
  add(state);
  for (const game of distinctMatches(matches).items) {
    const day = matchDay(game);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(game);
  }
  return [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([day, games]) => ({ day, games }));
}

function normalizedTeam(value) {
  return nameKey(value).replace(/[\u2010-\u2015-]/g, ' ').replace(/\s+/g, ' ');
}

function eksName(value) {
  return /^(?:eks|kiekko espoo)(?:\s|$)/.test(normalizedTeam(value));
}

/** A color alone never identifies either the club or the selected side. */
export function suggestedSide(game) {
  if (SIDES.has(game?.rosterPreset?.side)) return game.rosterPreset.side;
  const sides = [...SIDES].filter(side => eksName(game?.[side]));
  return sides.length === 1 ? sides[0] : null;
}

export function teamIdentity(game, side) {
  if (!SIDES.has(side)) return { key: '', label: '' };
  const label = text(game?.[side]);
  const preset = game?.rosterPreset;
  const presetId = preset?.side === side ? nameKey(preset.id) : '';
  if (presetId) return { key: `eks:${presetId}`, label: label || `EKS ${text(preset.id)}` };
  const normalized = normalizedTeam(label);
  const group = normalized.match(/^(?:eks|kiekko espoo)\s+(blue|black|white|yellow)$/)?.[1];
  if (EKS_GROUPS.has(group)) return { key: `eks:${group}`, label };
  if (/^(?:eks|kiekko espoo)$/.test(normalized)) return { key: 'eks', label };
  // A missing team name must not join unrelated matches into one team.
  return { key: normalized ? `team:${normalized}` : `unknown:${text(game?.id)}:${side}`, label };
}

function minutes(value) {
  if (value === '' || value === null || value === undefined) return 2;
  const parsed = Number(value);
  if (parsed === 2.01) return 2; // Historical bench-minor selector value.
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 1000 ? parsed : 0;
}

function rosterNames(game, side) {
  const names = new Map();
  for (const player of Array.isArray(game.roster) ? game.roster : []) {
    if ((player.team || 'home') !== side) continue;
    const n = number(player.n);
    if (n === '') continue;
    if (!names.has(n)) names.set(n, new Map());
    const display = text(player.name);
    if (display) names.get(n).set(nameKey(display), display);
  }
  return names;
}

/**
 * Count only explicitly selected matches and sides. A match ID counts once.
 * Match scores retain the app's score semantics; individual and shot statistics
 * exclude events explicitly marked as a shootout. Results count finished games.
 */
export function tournamentStats(selections = []) {
  const matches = [];
  const players = new Map();
  const goalies = new Map();
  const ids = new Set();
  const objects = new WeakSet();
  const chosen = distinctMatches((Array.isArray(selections) ? selections : []).filter(selection =>
    selection?.game && typeof selection.game === 'object' && SIDES.has(selection.side)), selection => selection.game);
  const issues = { unknownScorers: 0, unknownSaves: 0, unknownGoalsAgainst: 0, unnamedPlayers: 0, ambiguousPlayers: 0, duplicateMatches: chosen.duplicateMatches };
  const totals = { matches: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, saves: 0, shots: 0, penaltyMinutes: 0 };

  for (const [index, selection] of chosen.items.entries()) {
    const { game, side } = selection || {};
    if (!game || typeof game !== 'object' || !SIDES.has(side)) continue;
    const savedId = text(game.id);
    if (savedId ? ids.has(savedId) : objects.has(game)) continue;
    if (savedId) ids.add(savedId);
    objects.add(game);
    const id = savedId || `selection-${index}`;
    const { key: teamKey, label: teamName } = teamIdentity(game, side);
    const names = rosterNames(game, side);
    const gameGoalies = new Set();
    let attributionIncomplete = false;

    function participant(value) {
      const n = number(value);
      if (n === '') return null;
      const candidates = names.get(n);
      const conflicted = candidates?.size > 1;
      const name = candidates?.size === 1 ? [...candidates.values()][0] : '';
      const key = name
        ? JSON.stringify([teamKey, nameKey(name), n])
        : JSON.stringify([teamKey, 'match', id, n]);
      if (!players.has(key)) {
        players.set(key, {
          id: key, teamKey, teamName, n, name, numbers: [n],
          goals: 0, assists: 0, points: 0, penaltyMinutes: 0,
          identityIncomplete: !name || conflicted,
          matchIds: new Set(), conflicted: Boolean(conflicted),
        });
      }
      const player = players.get(key);
      player.matchIds.add(id);
      return player;
    }

    function goalkeeper(value) {
      const player = participant(value);
      if (!player) return null;
      if (!goalies.has(player.id)) {
        goalies.set(player.id, { player, saves: 0, goalsAgainst: 0, complete: true, matchIds: new Set() });
      }
      const goalie = goalies.get(player.id);
      goalie.matchIds.add(id);
      gameGoalies.add(player.id);
      return goalie;
    }

    for (const n of names.keys()) participant(n);
    // This creates a zero-shot row, but never attributes earlier events to this
    // selection. Historical attribution is read exclusively from each event.
    goalkeeper(game.activeGoalies?.[side]);

    const result = {
      id, game, side, teamKey, teamName, opponent: text(game[otherSide(side)]),
      goalsFor: 0, goalsAgainst: 0, finished: game.finished === true || game.status === 'finished',
    };
    for (const event of Array.isArray(game.events) ? game.events : []) {
      if (!event || !SIDES.has(event.team)) continue;
      const own = event.team === side;
      if (event.type === 'Maali') result[own ? 'goalsFor' : 'goalsAgainst'] += 1;
      if (event.phase === 'shootout') continue;

      if (event.type === 'Maali' && own) {
        totals.shots += 1;
        const scorer = participant(event.n);
        if (scorer) scorer.goals += 1;
        else issues.unknownScorers += 1;
        const scorerNumber = number(event.n);
        for (const n of new Set((Array.isArray(event.assists) ? event.assists : []).map(number))) {
          if (n !== '' && n !== scorerNumber) participant(n).assists += 1;
        }
      } else if (event.type === 'Maali') {
        const attribution = event.concededGoalie;
        if (attribution?.status === 'empty-net') continue;
        const goalie = attribution?.status === 'known' ? goalkeeper(attribution.number) : null;
        if (goalie) goalie.goalsAgainst += 1;
        else {
          issues.unknownGoalsAgainst += 1;
          attributionIncomplete = true;
        }
      } else if (event.type === 'Torjunta' && own) {
        totals.saves += 1;
        const goalie = goalkeeper(event.n);
        if (goalie) goalie.saves += 1;
        else {
          issues.unknownSaves += 1;
          attributionIncomplete = true;
        }
      } else if (event.type === 'Torjunta') {
        totals.shots += 1;
      } else if (event.type === 'Jäähy' && own) {
        const amount = minutes(event.minutes);
        totals.penaltyMinutes += amount;
        const player = participant(event.n);
        if (player) player.penaltyMinutes += amount;
      }
    }

    if (attributionIncomplete) {
      for (const key of gameGoalies) goalies.get(key).complete = false;
    }
    matches.push(result);
    totals.matches += 1;
    totals.goalsFor += result.goalsFor;
    totals.goalsAgainst += result.goalsAgainst;
    if (result.finished) {
      totals[result.goalsFor > result.goalsAgainst ? 'wins' : result.goalsFor < result.goalsAgainst ? 'losses' : 'draws'] += 1;
    }
  }

  // Keep conflicting identities separate and expose the uncertainty instead of
  // guessing that a reused jersey or a changed number represents one player.
  const byName = new Map();
  const byNumber = new Map();
  for (const player of players.values()) {
    if (!player.name) continue;
    for (const [map, key] of [[byName, [player.teamKey, nameKey(player.name)]], [byNumber, [player.teamKey, player.n]]]) {
      const encoded = JSON.stringify(key);
      if (!map.has(encoded)) map.set(encoded, []);
      map.get(encoded).push(player);
    }
  }
  for (const map of [byName, byNumber]) {
    for (const entries of map.values()) {
      if (entries.length > 1) entries.forEach(player => { player.conflicted = true; player.identityIncomplete = true; });
    }
  }

  function identity(player) {
    return {
      id: player.id, teamKey: player.teamKey, teamName: player.teamName,
      n: player.n, name: player.name, numbers: [...player.numbers], identityIncomplete: player.identityIncomplete,
    };
  }

  const playerRows = [...players.values()].map(player => {
    if (!player.name) issues.unnamedPlayers += 1;
    if (player.conflicted) issues.ambiguousPlayers += 1;
    return {
      ...identity(player), goals: player.goals, assists: player.assists,
      points: player.goals + player.assists, penaltyMinutes: player.penaltyMinutes,
      matches: player.matchIds.size,
    };
  }).sort((a, b) => b.points - a.points || b.goals - a.goals || nameKey(a.name).localeCompare(nameKey(b.name), 'fi') || Number(a.n) - Number(b.n) || a.teamKey.localeCompare(b.teamKey));
  playerRows.forEach((player, index) => {
    const previous = playerRows[index - 1];
    player.rank = previous && previous.points === player.points && previous.goals === player.goals ? previous.rank : index + 1;
  });

  const goalieRows = [...goalies.values()].map(goalie => {
    const shotsAgainst = goalie.saves + goalie.goalsAgainst;
    const complete = goalie.complete && !goalie.player.conflicted;
    return {
      ...identity(goalie.player), saves: goalie.saves, goalsAgainst: goalie.goalsAgainst,
      shotsAgainst, savePercentage: complete && shotsAgainst > 0 ? 100 * goalie.saves / shotsAgainst : null,
      complete, matches: goalie.matchIds.size,
    };
  }).sort((a, b) => (b.savePercentage ?? -1) - (a.savePercentage ?? -1) || b.saves - a.saves || Number(a.n) - Number(b.n) || a.teamKey.localeCompare(b.teamKey));

  return { matches, players: playerRows, goalies: goalieRows, totals, issues };
}
