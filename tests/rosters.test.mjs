import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  createGame, normalizeState, archiveAndNew, openArchive, getActiveGoalie, setActiveGoalie, recordSave,
} from '../model.js';

const rosters = JSON.parse(readFileSync(new URL('../rosters.json', import.meta.url), 'utf8'));
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
// Exercise the actual pure helpers without loading the DOM-bound application.
const helperSource = app.slice(app.indexOf('function rosterGoalkeepers('), app.indexOf('function presetGoalkeeperNote('));
const validatorSource = app.slice(app.indexOf('function validateRoster('), app.indexOf('\nlet rosterPresets='));
const helpers = vm.runInNewContext(`${helperSource}\n${validatorSource}\n({ rosterGoalkeepers, presetPlayers, presetGoalkeeper, validateRoster })`, {
  getActiveGoalie, tr: value => value,
});
const plain = value => JSON.parse(JSON.stringify(value));
const expectedTeams = [
  {
    id: 'blue', name: 'Blue', goalkeeper: { name: 'Mikkola', number: 29 },
    players: [[8, 'Kunttu'], [64, 'Kämäräinen'], [66, 'Heikel'], [77, 'Lehtinen'], [82, 'Taanonen'], [88, 'Pyykkö'], [98, 'Alho']],
  },
  {
    id: 'black', name: 'Black',
    goalkeepers: [{ name: 'Kouhia', number: 16 }, { name: 'Koponen', number: 61 }],
    players: [[8, 'Seppä'], [16, 'Kouhia'], [19, 'Pekkarinen'], [21, 'Kytölä'], [29, 'Hagelberg'], [61, 'Koponen'], [64, 'Laurila'], [92, 'Ahteela']],
  },
  {
    id: 'white', name: 'White',
    players: [[9, 'Moll'], [10, 'Pilv'], [14, 'Niemelä'], [15, 'Haho'], [20, 'Halme'], [26, 'Jantunen'], [51, 'Kulmala'], [58, 'Honkimaa'], [61, 'Koponen']],
  },
  {
    id: 'yellow', name: 'Yellow',
    players: [[11, 'Schlosser'], [12, 'Nylund'], [17, 'Hannonen'], [24, 'Kniazev'], [28, 'Lehto'], [89, 'Koski'], [91, 'Luukkanen'], [99, 'Myllysilta']],
  },
];

const historicalPreset = {
  id: 'blue', name: 'Blue', goalkeeper: { name: 'Kopiloff', number: null },
  players: [[58, 'Honkimaa'], [15, 'Haho'], [26, 'Jantunen'], [77, 'Koskela'], [19, 'Pekkarinen'], [64, 'Laurila']],
};

function fixturePlayers(preset) {
  const result = preset.players.map(([number, name]) => [number, name]);
  const keepers = preset.goalkeepers ?? (preset.goalkeeper ? [preset.goalkeeper] : []);
  for (const keeper of keepers) {
    if (keeper.number !== null && !result.some(([number]) => number === keeper.number)) result.push([keeper.number, keeper.name]);
  }
  return result;
}
function matchWithPreset(preset, side = 'away', source = rosters) {
  const game = createGame();
  game[side] = `EKS ${preset.name}`;
  game[side === 'home' ? 'away' : 'home'] = source.opponent;
  game.roster = fixturePlayers(preset).map(([number, name]) => ({ n: String(number), name, team: side }));
  game.rosterPreset = {
    event: source.event, updated: source.updated, id: preset.id, side,
    ...(preset.goalkeeper ? { goalkeeper: structuredClone(preset.goalkeeper) } : {}),
    ...(preset.goalkeepers ? { goalkeepers: structuredClone(preset.goalkeepers) } : {}),
  };
  return game;
}

test('EVU Hopeakiekko presets contain exactly the supplied 12 December tournament rosters', () => {
  assert.deepEqual(rosters, {
    schema: 1, event: 'EVU Hopeakiekko 12.12.2026', updated: '2026-12-11', opponent: 'Vastustaja', side: 'home',
    teams: expectedTeams,
  });
});

test('the four public presets contain 33 surname-only player entries and only explicitly supplied goalkeeper roles', () => {
  const expectedCounts = { blue: 8, black: 8, white: 9, yellow: 8 };
  let total = 0;
  for (const team of rosters.teams) {
    const players = fixturePlayers(team);
    total += players.length;
    assert.equal(players.length, expectedCounts[team.id], team.id);
    assert.equal(new Set(players.map(([number]) => number)).size, players.length, `${team.id}: no repeated jersey`);
    for (const [number, surname] of players) {
      assert.ok(Number.isInteger(number) && number >= 0 && number <= 99, team.id);
      assert.ok(typeof surname === 'string' && surname.length > 0 && !/\s/.test(surname), `${team.id}: ${surname}`);
    }
    assert.ok(Object.keys(team).every(key => ['id', 'name', 'players', 'goalkeeper', 'goalkeepers'].includes(key)), 'no staff, schedule or contact metadata');
  }
  assert.equal(total, 33);
  const black = rosters.teams.find(team => team.id === 'black');
  assert.equal(Object.hasOwn(black, 'goalkeeper'), false, 'neither of the two Black goalkeepers is selected as the sole default');
  assert.equal(black.players.length, 8, 'older clients retain both Black goalkeepers as selectable players');
  for (const keeper of black.goalkeepers) assert.deepEqual(black.players.find(([number]) => number === keeper.number), [keeper.number, keeper.name]);
  for (const id of ['white', 'yellow']) {
    const team = rosters.teams.find(item => item.id === id);
    assert.equal(Object.hasOwn(team, 'goalkeeper'), false, `${id}: do not inherit an older goalkeeper role`);
    assert.equal(Object.hasOwn(team, 'goalkeepers'), false, `${id}: do not infer a role from another team`);
  }
  assert.deepEqual(rosters.teams.find(team => team.id === 'white').players.find(([n]) => n === 61), [61, 'Koponen'], 'the supplied same player may appear in more than one group');
});

test('bundled offline presets match the downloadable roster file exactly', () => {
  const match = app.match(/let\s+rosterPresets\s*=\s*validateRoster\((\{[\s\S]*?\})\);/);
  assert.ok(match, 'app.js must include a JSON roster fallback');
  assert.deepEqual(JSON.parse(match[1]), rosters);
});

test('preset helpers include numbered goalkeepers exactly once and keep legacy unnumbered roles separate', () => {
  const before = structuredClone(rosters);
  for (const team of rosters.teams) {
    const result = helpers.presetPlayers(team);
    assert.deepEqual(plain(result), fixturePlayers(team));
    assert.equal(new Set(result.map(([number]) => number)).size, result.length);
    result[0][1] = 'Changed copy';
  }
  assert.deepEqual(rosters, before, 'a match must receive independent player tuples');
  assert.deepEqual(plain(helpers.rosterGoalkeepers(rosters.teams[0])), [{ name: 'Mikkola', number: 29 }]);
  assert.deepEqual(plain(helpers.rosterGoalkeepers(rosters.teams[1])), [{ name: 'Kouhia', number: 16 }, { name: 'Koponen', number: 61 }]);
  assert.deepEqual(plain(helpers.rosterGoalkeepers(rosters.teams[2])), []);
  assert.deepEqual(plain(helpers.rosterGoalkeepers(rosters.teams[3])), []);
  assert.deepEqual(plain(helpers.presetPlayers(historicalPreset)), historicalPreset.players);
  assert.deepEqual(plain(helpers.rosterGoalkeepers(historicalPreset)), [{ name: 'Kopiloff', number: null }]);
});

test('preset name lookup matches a chosen jersey without guessing between Black keepers or renaming a substitute', () => {
  const black = matchWithPreset(rosters.teams.find(team => team.id === 'black'), 'home');
  assert.equal(helpers.presetGoalkeeper('home', black), null);
  assert.equal(helpers.presetGoalkeeper('away', black), null);
  assert.equal(helpers.presetGoalkeeper('home', setActiveGoalie(black, 'home', '16')).name, 'Kouhia');
  assert.equal(helpers.presetGoalkeeper('home', setActiveGoalie(black, 'home', '61')).name, 'Koponen');
  assert.equal(helpers.presetGoalkeeper('home', setActiveGoalie(black, 'home', '31')), null);
  const blue = matchWithPreset(rosters.teams.find(team => team.id === 'blue'), 'home');
  assert.equal(helpers.presetGoalkeeper('home', setActiveGoalie(blue, 'home', '29')).name, 'Mikkola');
  assert.equal(helpers.presetGoalkeeper('home', setActiveGoalie(blue, 'home', '31')), null, 'a numbered preset must not name a different substitute jersey');
  const legacy = setActiveGoalie(matchWithPreset(historicalPreset, 'home'), 'home', '31');
  assert.equal(helpers.presetGoalkeeper('home', legacy).name, 'Kopiloff', 'retain the legacy single unnumbered keeper behavior');
  const zero = matchWithPreset({ id: 'zero', name: 'Zero', players: [[0, 'Nolla']], goalkeepers: [{ name: 'Nolla', number: 0 }] }, 'away');
  assert.equal(helpers.presetGoalkeeper('away', setActiveGoalie(zero, 'away', '0')).name, 'Nolla');
});

test('roster validation rejects ambiguous, repeated or conflicting goalkeeper roles while retaining legacy support', () => {
  assert.doesNotThrow(() => helpers.validateRoster(rosters));
  assert.doesNotThrow(() => helpers.validateRoster({ ...rosters, teams: [structuredClone(historicalPreset)] }));
  const mutations = [
    team => { team.goalkeepers = null; },
    team => { team.goalkeepers = {}; },
    team => { team.goalkeeper = { name: 'Unknown', number: 31 }; },
    team => { team.goalkeepers.push({ ...team.goalkeepers[0] }); },
    team => { team.goalkeepers[0].name = 'Wrong surname'; },
    team => { team.goalkeepers[0].name = ''; },
    team => { team.goalkeepers[0].number = '16'; },
    team => { team.goalkeepers[0].number = 100; },
    team => { team.goalkeepers[0].number = -1; },
  ];
  for (const mutate of mutations) {
    const invalid = structuredClone(rosters);
    mutate(invalid.teams.find(team => team.id === 'black'));
    assert.throws(() => helpers.validateRoster(invalid), /maalivahtitieto/);
  }
});

test('legacy unnumbered goalkeeper metadata survives backup normalization independently of numbered rosters and active choices', () => {
  const source = { event: 'GrIFK – EKS', updated: '2026-11-28', opponent: 'GrIFK' };
  for (const side of ['home', 'away']) {
    const original = matchWithPreset(historicalPreset, side, source);
    const before = structuredClone(original);
    const normalized = normalizeState(original);
    const restored = normalizeState(JSON.parse(JSON.stringify(normalized)));
    assert.deepEqual(restored.rosterPreset, before.rosterPreset);
    assert.deepEqual(restored.roster, before.roster);
    assert.deepEqual(restored.activeGoalies, { home: null, away: null });
    assert.equal(restored.roster.length, 6);
    assert.equal(restored.roster.some(player => player.name === historicalPreset.goalkeeper.name), false);
    restored.rosterPreset.goalkeeper.name = 'Muutos';
    assert.deepEqual(normalized.rosterPreset, before.rosterPreset);
    assert.deepEqual(original, before);
  }
});

test('both Black goalkeeper roles survive backup and archive round trips without choosing or duplicating a player', () => {
  const preset = rosters.teams.find(team => team.id === 'black');
  for (const side of ['home', 'away']) {
    const original = matchWithPreset(preset, side);
    const restored = normalizeState(JSON.parse(JSON.stringify(original)));
    assert.deepEqual(restored.rosterPreset.goalkeepers, [{ name: 'Kouhia', number: 16 }, { name: 'Koponen', number: 61 }]);
    assert.equal(restored.roster.length, 8);
    assert.equal(new Set(restored.roster.map(player => player.n)).size, 8);
    assert.deepEqual(restored.activeGoalies, { home: null, away: null });

    const withoutChoice = recordSave(restored, { team: side, time: 12, period: 1 });
    assert.equal(withoutChoice.events[0].n, '', 'the first listed goalkeeper must not be inferred');
    const first = recordSave(setActiveGoalie(withoutChoice, side, '16'), { team: side, time: 15, period: 1 });
    const second = recordSave(setActiveGoalie(first, side, '61'), { team: side, time: 18, period: 1 });
    assert.deepEqual(second.events.map(event => event.n), ['', '16', '61']);
    assert.equal(second.roster.length, 8);
    assert.deepEqual(second.rosterPreset, restored.rosterPreset);

    const next = archiveAndNew(second);
    assert.equal(Object.hasOwn(next, 'rosterPreset'), false);
    assert.deepEqual(next.roster, []);
    assert.deepEqual(next.activeGoalies, { home: null, away: null });
    const reopened = openArchive(normalizeState(JSON.parse(JSON.stringify(next))), second.id);
    assert.deepEqual(reopened.rosterPreset, second.rosterPreset);
    assert.equal(reopened.activeGoalies[side], '61');
    assert.deepEqual(reopened.events, second.events);
    reopened.rosterPreset.goalkeepers[0].name = 'Muutos';
    assert.equal(second.rosterPreset.goalkeepers[0].name, 'Kouhia');
    assert.equal(original.rosterPreset.goalkeepers[0].name, 'Kouhia');
    assert.equal(preset.goalkeepers[0].name, 'Kouhia');
  }
});

test('legacy preset metadata does not change explicit save choices and is archived while the next match resets', () => {
  let game = matchWithPreset(historicalPreset, 'away', { event: 'GrIFK – EKS', updated: '2026-11-28', opponent: 'GrIFK' });
  game = setActiveGoalie(setActiveGoalie(game, 'home', '30'), 'away', '');
  const presetSnapshot = structuredClone(game.rosterPreset);
  game = recordSave(game, { team: 'away', period: 1, time: 12 });
  game = recordSave(game, { team: 'home', period: 1, time: 15 });
  const restored = normalizeState(JSON.parse(JSON.stringify(game)));
  assert.deepEqual(restored.rosterPreset, presetSnapshot);
  assert.deepEqual(restored.activeGoalies, { home: '30', away: '' });
  assert.deepEqual(restored.events.map(event => [event.team, event.n]), [['away', ''], ['home', '30']]);

  const next = archiveAndNew(restored);
  assert.deepEqual(next.activeGoalies, { home: null, away: null });
  assert.deepEqual(next.roster, []);
  assert.deepEqual(next.events, []);
  assert.equal(Object.hasOwn(next, 'rosterPreset'), false);
  assert.deepEqual(next.archive[0].rosterPreset, presetSnapshot);
  assert.deepEqual(next.archive[0].activeGoalies, { home: '30', away: '' });

  const reopened = openArchive(normalizeState(JSON.parse(JSON.stringify(next))), game.id);
  assert.deepEqual(reopened.rosterPreset, presetSnapshot);
  assert.deepEqual(reopened.activeGoalies, { home: '30', away: '' });
  assert.deepEqual(reopened.events, restored.events);
  next.archive[0].rosterPreset.goalkeeper.name = 'Muutos';
  assert.deepEqual(restored.rosterPreset, presetSnapshot);
  assert.deepEqual(reopened.rosterPreset, presetSnapshot);
});
