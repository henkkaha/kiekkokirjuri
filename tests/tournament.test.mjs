import test from 'node:test';
import assert from 'node:assert/strict';
import { dayGroups, matchDay, suggestedSide, teamIdentity, tournamentStats } from '../tournament.js';

function game(id, overrides = {}) {
  return {
    id, date: '2026-12-12T08:00:00.000Z', home: 'EKS Blue', away: 'GrIFK',
    roster: [], events: [], archive: [], activeGoalies: { home: null, away: null },
    ...overrides,
  };
}
const player = (n, name, team = 'home') => ({ n: String(n), name, team });
const event = (type, team, n = '', extra = {}) => ({ type, team, n: String(n), assists: [], period: 1, time: 10, ...extra });
const goal = (team, n, extra = {}) => event('Maali', team, n, extra);
const save = (team, n, extra = {}) => event('Torjunta', team, n, extra);
const known = number => ({ status: 'known', number: String(number) });
const selected = (value, side = 'home') => ({ game: value, side });

test('match days prefer a valid explicit calendar day and preserve date-only imports', () => {
  assert.equal(matchDay({ matchDay: '2026-12-10', date: '2026-12-12T22:30:00Z' }), '2026-12-10');
  assert.equal(matchDay({ matchDay: '2026-02-29', date: '2026-12-12T22:30:00Z' }), '2026-12-13');
  assert.equal(matchDay({ matchDay: '2028-02-29' }), '2028-02-29');
  assert.equal(matchDay({ date: '2026-12-12' }), '2026-12-12');
  for (const date of [undefined, '', 'not-a-date', '2026-02-30', '2026-02-30T23:30:00Z', '12/12/2026', '2026-12-12T23:30:00']) {
    assert.equal(matchDay({ date }), '', `do not guess a day for ${date}`);
  }
});

test('Helsinki days handle midnight and both daylight-saving transitions', () => {
  const cases = [
    ['2026-12-12T21:59:59Z', '2026-12-12'],
    ['2026-12-12T22:00:00Z', '2026-12-13'],
    ['2026-06-12T20:59:59Z', '2026-06-12'],
    ['2026-06-12T21:00:00Z', '2026-06-13'],
    ['2026-03-28T22:30:00Z', '2026-03-29'],
    ['2026-03-29T21:30:00Z', '2026-03-30'],
    ['2026-10-24T21:30:00Z', '2026-10-25'],
    ['2026-10-25T21:30:00Z', '2026-10-25'],
    ['2026-10-25T22:30:00Z', '2026-10-26'],
    ['2026-12-12T23:30:00-05:00', '2026-12-13'],
  ];
  for (const [date, expected] of cases) assert.equal(matchDay({ date }), expected, date);
});

test('day groups retain the active revision once, flatten old archives, and keep unknown dates last', () => {
  const earlier = game('earlier', { date: '2026-12-11T08:00:00Z' });
  const stale = game('current', { events: [goal('home', 15)], archive: [earlier] });
  const current = game('current', {
    events: [goal('home', 15), goal('home', 15)],
    archive: [stale, game('later', { matchDay: '2026-12-13' }), game('undated', { date: '' }), earlier],
  });
  const before = structuredClone(current);
  const groups = dayGroups(current);
  assert.deepEqual(groups.map(group => [group.day, group.games.map(match => match.id)]), [
    ['2026-12-13', ['later']], ['2026-12-12', ['current']], ['2026-12-11', ['earlier']], ['', ['undated']],
  ]);
  assert.equal(groups[1].games[0], current);
  assert.equal(groups[1].games[0].events.length, 2);
  assert.deepEqual(current, before);
  assert.deepEqual(dayGroups(null), []);
});

test('side suggestions use explicit selection or an unambiguous EKS name, never a shirt color', () => {
  assert.equal(suggestedSide(game('a')), 'home');
  assert.equal(suggestedSide(game('a', { home: 'GrIFK', away: 'Kiekko–Espoo Yellow' })), 'away');
  assert.equal(suggestedSide(game('a', { away: 'EKS White' })), null);
  assert.equal(suggestedSide(game('a', { home: 'GrIFK', away: 'EVU', teamColors: { home: 'blue' } })), null);
  assert.equal(suggestedSide(game('a', { rosterPreset: { side: 'away' }, away: 'Vieras' })), 'away');
  assert.equal(suggestedSide(game('a', { home: 'Eksperimentti' })), null);
});

test('team identity follows the EKS group across side, name formatting, and shirt-color changes', () => {
  const preset = game('a', { rosterPreset: { side: 'home', id: 'blue' }, teamColors: { home: 'yellow' } });
  const manual = game('b', { home: 'GrIFK', away: '  Kiekko-Espoo   BLUE ', teamColors: { away: 'black' } });
  assert.equal(teamIdentity(preset, 'home').key, teamIdentity(manual, 'away').key);
  assert.notEqual(teamIdentity(preset, 'home').key, teamIdentity(game('c', { home: 'EKS White' }), 'home').key);
  assert.equal(teamIdentity(game('d', { home: '  GRIFK  ' }), 'home').key, teamIdentity(game('e', { home: 'GrIFK' }), 'home').key);
  assert.notEqual(teamIdentity(game('f', { home: '' }), 'home').key, teamIdentity(game('g', { home: '' }), 'home').key);
});

test('same-day statistics follow the selected team through a home/away swap', () => {
  const first = game('first', {
    finished: true, rosterPreset: { id: 'blue', side: 'home' },
    roster: [player(15, 'Haho'), player(12, 'Nylund'), player(29, 'Mikkola')],
    events: [
      goal('home', 15, { assists: ['12'] }), goal('home', 15, { assists: ['12'] }),
      goal('away', 8, { concededGoalie: known(29) }),
      save('home', 29), save('home', 29), save('home', 29), save('away', 31), save('away', 31),
      event('Jäähy', 'home', 12, { minutes: 2 }),
    ],
  });
  const second = game('second', {
    home: 'EVU', away: 'Kiekko-Espoo Blue', rosterPreset: { id: 'blue', side: 'away' },
    roster: [player(15, 'Haho', 'away'), player(12, 'Nylund', 'away'), player(29, 'Mikkola', 'away')],
    events: [
      goal('away', 15, { assists: ['12'] }), goal('home', 7, { concededGoalie: known(29) }),
      save('away', 29), save('away', 29), save('away', 29), save('away', 29), save('home', 32),
    ],
  });
  const stats = tournamentStats([selected(first), selected(second, 'away')]);
  assert.deepEqual(stats.totals, { matches: 2, wins: 1, draws: 0, losses: 0, goalsFor: 3, goalsAgainst: 2, saves: 7, shots: 6, penaltyMinutes: 2 });
  assert.deepEqual(stats.matches.map(match => [match.id, match.side, match.opponent, match.finished]), [
    ['first', 'home', 'GrIFK', true], ['second', 'away', 'EVU', false],
  ]);
  assert.equal(stats.players.find(row => row.name === 'Haho').goals, 3);
  assert.equal(stats.players.find(row => row.name === 'Haho').matches, 2);
  assert.equal(stats.players.find(row => row.name === 'Nylund').assists, 3);
  assert.equal(stats.players.find(row => row.name === 'Nylund').penaltyMinutes, 2);
  assert.equal(stats.goalies.length, 1);
  assert.equal(stats.goalies[0].savePercentage, 700 / 9);
  assert.equal(stats.goalies[0].matches, 2);
  assert.deepEqual(stats.issues, { unknownScorers: 0, unknownSaves: 0, unknownGoalsAgainst: 0, unnamedPlayers: 0, ambiguousPlayers: 0, duplicateMatches: 0 });
});

test('standings count only finished matches, including legacy finished status', () => {
  const stats = tournamentStats([
    selected(game('win', { finished: true, events: [goal('home', 1)] })),
    selected(game('loss', { status: 'finished', events: [goal('away', 1)] })),
    selected(game('draw', { finished: true })),
    selected(game('live')),
  ]);
  assert.deepEqual([stats.totals.matches, stats.totals.wins, stats.totals.draws, stats.totals.losses], [4, 1, 1, 1]);
});

test('points omit duplicate and self assists, and equal points/goals share competition rank', () => {
  const stats = tournamentStats([selected(game('points', {
    roster: [player(1, 'A'), player(2, 'B'), player(3, 'C')],
    events: [
      goal('home', 2, { assists: ['2', '1', '01', '', '2'] }), goal('home', 2),
      goal('home', 3), goal('home', 3), goal('home', 1),
    ],
  }))]);
  assert.deepEqual(stats.players.map(row => [row.name, row.goals, row.assists, row.points, row.rank]), [
    ['B', 2, 0, 2, 1], ['C', 2, 0, 2, 1], ['A', 1, 1, 2, 3],
  ]);
});

test('identical jersey and surname across different EKS groups stay separate', () => {
  const stats = tournamentStats([
    selected(game('blue', { roster: [player(15, 'Haho')], events: [goal('home', 15)] })),
    selected(game('white', { home: 'EKS White', roster: [player(15, 'Haho')], events: [goal('home', 15)] })),
  ]);
  assert.equal(stats.players.length, 2);
  assert.deepEqual(stats.players.map(row => row.goals), [1, 1]);
  assert.equal(new Set(stats.players.map(row => row.teamKey)).size, 2);
  assert.equal(stats.issues.ambiguousPlayers, 0);
});

test('name case and Unicode normalization merge a known identity without losing its surname', () => {
  const stats = tournamentStats([
    selected(game('a', { roster: [player('028', '  Kipinä ')], events: [goal('home', 28)] })),
    selected(game('b', { roster: [player(28, 'KIPINA\u0308')], events: [goal('home', 28)] })),
  ]);
  assert.equal(stats.players.length, 1);
  assert.deepEqual([stats.players[0].name, stats.players[0].n, stats.players[0].matches, stats.players[0].goals], ['Kipinä', '28', 2, 2]);
});

test('changed numbers and reused numbers create separate flagged player rows', () => {
  const stats = tournamentStats([
    selected(game('a', { roster: [player(15, 'Haho')], events: [goal('home', 15)] })),
    selected(game('b', { roster: [player(16, 'Haho')], events: [goal('home', 16)] })),
    selected(game('c', { roster: [player(15, 'Niemelä')], events: [goal('home', 15)] })),
  ]);
  assert.equal(stats.players.length, 3);
  assert.equal(stats.issues.ambiguousPlayers, 3);
  assert.equal(stats.players.every(row => row.identityIncomplete), true);
  assert.deepEqual(stats.players.map(row => row.goals), [1, 1, 1]);
});

test('unnamed jerseys are scoped to one match and unknown scorers never become jersey zero', () => {
  const stats = tournamentStats([
    selected(game('a', { events: [goal('home', 15), goal('home', '', { assists: ['15'] })] })),
    selected(game('b', { events: [goal('home', 15)] })),
  ]);
  assert.equal(stats.players.length, 2);
  assert.equal(stats.players.every(row => row.n === '15' && row.name === '' && row.matches === 1), true);
  assert.equal(stats.players.reduce((sum, row) => sum + row.goals, 0), 2);
  assert.equal(stats.players.reduce((sum, row) => sum + row.assists, 0), 1);
  assert.equal(stats.issues.unknownScorers, 1);
  assert.equal(stats.issues.unnamedPlayers, 2);
  assert.equal(stats.totals.goalsFor, 3);
});

test('conflicting names on the same roster jersey do not silently assign the event to either child', () => {
  const stats = tournamentStats([selected(game('conflict', {
    roster: [player(15, 'Haho'), player(15, 'Niemelä')], events: [goal('home', 15)],
  }))]);
  assert.equal(stats.players.length, 1);
  assert.equal(stats.players[0].name, '');
  assert.equal(stats.players[0].identityIncomplete, true);
  assert.equal(stats.players[0].goals, 1);
  assert.equal(stats.issues.ambiguousPlayers, 1);
});

test('goalkeeper changes use each event snapshot and preserve a legitimate zero percent', () => {
  const stats = tournamentStats([selected(game('keepers', {
    roster: [player(29, 'Mikkola'), player(61, 'Koponen')], activeGoalies: { home: '61', away: null },
    events: [save('home', 29), save('home', 29), goal('away', 10, { concededGoalie: known(29) }), goal('away', 10, { concededGoalie: known(61) })],
  }))]);
  const old = stats.goalies.find(row => row.n === '29');
  const current = stats.goalies.find(row => row.n === '61');
  assert.deepEqual([old.saves, old.goalsAgainst, old.shotsAgainst, old.savePercentage, old.complete], [2, 1, 3, 200 / 3, true]);
  assert.deepEqual([current.saves, current.goalsAgainst, current.savePercentage, current.complete], [0, 1, 0, true]);
});

test('tournament save percentage uses summed shots, never an average of match percentages', () => {
  const stats = tournamentStats([
    selected(game('short', { roster: [player(29, 'Mikkola')], events: [save('home', 29)] })),
    selected(game('long', {
      roster: [player(29, 'Mikkola')],
      events: [save('home', 29), ...Array.from({ length: 8 }, () => goal('away', 10, { concededGoalie: known(29) }))],
    })),
  ]);
  assert.equal(stats.goalies[0].saves, 2);
  assert.equal(stats.goalies[0].shotsAgainst, 10);
  assert.equal(stats.goalies[0].savePercentage, 20);
});

test('an unknown save or conceded goal invalidates every involved keeper in that game only', () => {
  const stats = tournamentStats([
    selected(game('unknown', {
      roster: [player(29, 'Mikkola'), player(61, 'Koponen')], activeGoalies: { home: '61' },
      events: [save('home', 29), save('home', ''), goal('away', 1), goal('away', 1, { concededGoalie: known(61) })],
    })),
    selected(game('known', { roster: [player(16, 'Kouhia')], events: [save('home', 16)] })),
  ]);
  for (const n of ['29', '61']) {
    const goalie = stats.goalies.find(row => row.n === n);
    assert.equal(goalie.complete, false);
    assert.equal(goalie.savePercentage, null);
  }
  assert.equal(stats.goalies.find(row => row.n === '16').savePercentage, 100);
  assert.equal(stats.issues.unknownSaves, 1);
  assert.equal(stats.issues.unknownGoalsAgainst, 1);
  assert.equal(stats.totals.saves, 3, 'unknown saves still count for the team');
});

test('an active keeper never receives an old unknown goal automatically', () => {
  const stats = tournamentStats([selected(game('legacy', {
    roster: [player(29, 'Mikkola')], activeGoalies: { home: '29' },
    events: [save('home', 29), goal('away', 10)],
  }))]);
  assert.equal(stats.goalies[0].goalsAgainst, 0);
  assert.equal(stats.goalies[0].savePercentage, null);
  assert.equal(stats.issues.unknownGoalsAgainst, 1);
});

test('empty-net goals count in the score and do not spoil a keeper percentage', () => {
  const stats = tournamentStats([selected(game('empty-net', {
    roster: [player(29, 'Mikkola')],
    events: [save('home', 29), goal('away', 10, { concededGoalie: { status: 'empty-net' } })],
  }))]);
  assert.equal(stats.totals.goalsAgainst, 1);
  assert.equal(stats.goalies[0].goalsAgainst, 0);
  assert.equal(stats.goalies[0].savePercentage, 100);
  assert.equal(stats.issues.unknownGoalsAgainst, 0);
});

test('shootout and legacy shot attempts stay outside regular player and keeper statistics', () => {
  const stats = tournamentStats([selected(game('shootout', {
    roster: [player(15, 'Haho'), player(29, 'Mikkola')],
    events: [
      goal('home', 15), save('home', 29),
      goal('home', 15, { phase: 'shootout', assists: ['15'] }),
      goal('away', 10, { phase: 'shootout' }),
      save('home', '', { phase: 'shootout' }), save('away', 31, { phase: 'shootout' }),
      event('Laukaus', 'home', 15),
    ],
  }))]);
  assert.deepEqual([stats.matches[0].goalsFor, stats.matches[0].goalsAgainst], [2, 1]);
  assert.equal(stats.players.find(row => row.n === '15').goals, 1);
  assert.equal(stats.goalies[0].savePercentage, 100);
  assert.deepEqual([stats.totals.shots, stats.totals.saves, stats.issues.unknownSaves, stats.issues.unknownGoalsAgainst], [1, 1, 0, 0]);
});

test('zero-shot selected goalkeeper has no percentage and jersey zero remains valid', () => {
  const stats = tournamentStats([selected(game('zero', {
    roster: [player(0, 'Nolla')], activeGoalies: { home: '0' },
  }))]);
  assert.equal(stats.goalies.length, 1);
  assert.deepEqual([stats.goalies[0].n, stats.goalies[0].shotsAgainst, stats.goalies[0].savePercentage, stats.goalies[0].complete], ['0', 0, null, true]);
  const later = tournamentStats([selected(game('one', { roster: [player(0, 'Nolla')], events: [save('home', '00')] }))]);
  assert.equal(later.goalies[0].n, '0');
  assert.equal(later.goalies[0].savePercentage, 100);
});

test('known unnamed goalies remain separate per match while keeping exact within-match percentages', () => {
  const stats = tournamentStats([
    selected(game('a', { events: [save('home', 29)] })),
    selected(game('b', { events: [goal('away', 10, { concededGoalie: known(29) })] })),
  ]);
  assert.equal(stats.goalies.length, 2);
  assert.deepEqual(stats.goalies.map(row => row.savePercentage), [100, 0]);
  assert.equal(stats.goalies.every(row => row.identityIncomplete && row.matches === 1), true);
});

test('duplicate match selections count once even when selected with a different side', () => {
  const current = game('same', { roster: [player(15, 'Haho')], events: [goal('home', 15), goal('home', 15)] });
  const stale = game('same', { events: [goal('home', 15)] });
  const stats = tournamentStats([selected(current), selected(stale), selected(current, 'away')]);
  assert.equal(stats.totals.matches, 1);
  assert.equal(stats.totals.goalsFor, 2);
  assert.equal(stats.players[0].goals, 2);
  assert.equal(stats.matches[0].game, current);
});

test('penalty totals preserve historical bench minors and team penalties without a player', () => {
  const stats = tournamentStats([selected(game('penalties', {
    roster: [player(15, 'Haho')],
    events: [event('Jäähy', 'home', 15, { minutes: 2.01 }), event('Jäähy', 'home', '', { minutes: 10 })],
  }))]);
  assert.equal(stats.totals.penaltyMinutes, 12);
  assert.equal(stats.players[0].penaltyMinutes, 2);
  assert.equal(stats.players.length, 1);
});

test('aggregation leaves frozen inputs untouched and returns empty results for no selections', () => {
  const source = game('frozen', {
    roster: [player(15, 'Haho')], events: [goal('home', 15, { assists: ['12'] })],
  });
  const before = structuredClone(source);
  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  freeze(source);
  const selections = [selected(source)];
  freeze(selections);
  const result = tournamentStats(selections);
  assert.equal(result.totals.goalsFor, 1);
  assert.deepEqual(source, before);
  const empty = tournamentStats();
  assert.deepEqual([empty.matches, empty.players, empty.goalies], [[], [], []]);
  assert.equal(Object.values(empty.totals).every(value => value === 0), true);
  assert.equal(Object.values(empty.issues).every(value => value === 0), true);
});
