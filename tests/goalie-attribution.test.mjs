import test from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage } from '../i18n.js?v=0.9.0';
import {
  createGame, normalizeState, validateEvent, goalieForGoal, getActiveGoalie,
  setActiveGoalie, setMatchGoalie, setEventGoalie, recordSave, snapshot, archiveAndNew, openArchive,
  score, teamStats, playerStats,
} from '../model.js';

const event = (id, type, team, fields = {}) => ({
  id, type, team, n: '', assists: [], period: 1, time: 20, ...fields,
});

test('a goal captures the opposing keeper, including zero, independently of later selections', () => {
  let game = setActiveGoalie(createGame(), 'home', '31');
  assert.deepEqual(goalieForGoal(game, 'home'), { status: 'unknown' });
  assert.deepEqual(goalieForGoal(setActiveGoalie(game, 'away', ''), 'home'), { status: 'unknown' });
  game = setActiveGoalie(game, 'away', 0);
  assert.deepEqual(goalieForGoal(game, 'home'), { status: 'known', number: '0' });
  assert.deepEqual(goalieForGoal(game, 'away'), { status: 'known', number: '31' });
  game.events.push(validateEvent(event('goal-1', 'Maali', 'home', {
    n: '7', concededGoalie: goalieForGoal(game, 'home'),
  }), game));
  game = recordSave(game, { team: 'away', time: 21 });
  const before = structuredClone(game);
  const changed = setActiveGoalie(game, 'away', '33');
  assert.deepEqual(changed.events, before.events);
  assert.equal(changed.events[0].concededGoalie.number, '0');
  assert.equal(changed.events[1].n, '0');
  assert.deepEqual(goalieForGoal(changed, 'home'), { status: 'known', number: '33' });
  assert.deepEqual(game, before);
});

test('historical goals without attribution stay unknown through import, editing, and selection', () => {
  const raw = setActiveGoalie(createGame(), 'away', '29');
  raw.events = [event('old-goal', 'Maali', 'home')];
  raw.archive = [{ ...snapshot(raw), id: 'old-match' }];
  const before = structuredClone(raw);
  let game = normalizeState(raw);
  game = setActiveGoalie(game, 'away', '35');
  game.events[0] = validateEvent({ ...game.events[0], detail: 'Korjattu aika', time: 21 }, game);
  assert.equal(Object.hasOwn(game.events[0], 'concededGoalie'), false);
  assert.equal(Object.hasOwn(game.archive[0].events[0], 'concededGoalie'), false);
  assert.equal(Object.hasOwn(snapshot(game).events[0], 'concededGoalie'), false);
  assert.deepEqual(raw, before);
});

test('goal metadata is normalized without discarding custom backup fields or sharing references', () => {
  const game = createGame();
  const input = event('goal', 'Maali', 'home', {
    concededGoalie: { status: 'known', number: '000', source: { note: 'Toimitsijan vahvistama' } },
    phase: 'regular', custom: { original: true },
  });
  const before = structuredClone(input);
  const validated = validateEvent(input, game);
  assert.deepEqual(validated.concededGoalie, {
    status: 'known', number: '0', source: { note: 'Toimitsijan vahvistama' },
  });
  const restored = normalizeState({ ...game, events: [input] });
  assert.deepEqual(restored.events[0].concededGoalie, validated.concededGoalie);
  assert.deepEqual(restored.events[0].custom, input.custom);
  validated.concededGoalie.source.note = 'Muutos';
  restored.events[0].custom.original = false;
  assert.deepEqual(input, before);
  for (const status of ['unknown', 'empty-net']) {
    assert.deepEqual(validateEvent({ ...input, concededGoalie: { status } }, game).concededGoalie, { status });
  }
});

test('invalid goal attribution rejects the entire imported archive and never mutates the source', () => {
  const invalid = [
    null, [], true, '29', {}, { status: 'other' }, { status: 'known' },
    ...[undefined, null, '', '  ', false, -1, 100, '1e1'].map(number => ({ status: 'known', number })),
    { status: 'unknown', number: '29' }, { status: 'empty-net', number: '' },
  ];
  for (const concededGoalie of invalid) {
    const raw = createGame();
    raw.events = [event('valid-first', 'Torjunta', 'home', { n: '29' })];
    raw.archive = [{ ...snapshot(createGame()), events: [event('bad-goal', 'Maali', 'away', { concededGoalie })] }];
    const before = structuredClone(raw);
    assert.throws(() => normalizeState(raw));
    assert.throws(() => validateEvent(raw.archive[0].events[0], raw));
    assert.deepEqual(raw, before);
  }
});

test('goal/save phases validate and persist while the existing match score semantics remain unchanged', () => {
  const game = createGame();
  game.events = [
    validateEvent(event('goal', 'Maali', 'home', { n: '7', phase: 'shootout', concededGoalie: { status: 'unknown' } }), game),
    validateEvent(event('save', 'Torjunta', 'home', { n: '31', phase: 'shootout' }), game),
    validateEvent(event('regular', 'Torjunta', 'away', { n: '0', phase: 'regular' }), game),
  ];
  assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(game))).events, game.events);
  assert.deepEqual(score(game), { home: 1, away: 0 });
  assert.equal(teamStats(game).home.saves, 1);
  assert.equal(playerStats(game, 'home').find(player => player.n === '7').goals, 1);
  for (const phase of [null, '', 'overtime', 'SHOOTOUT', true, 0, {}]) {
    for (const type of ['Maali', 'Torjunta']) {
      const input = event('bad-phase', type, 'home', { phase });
      assert.throws(() => validateEvent(input, game), /pelivaihe/);
      const raw = { ...game, events: [input] };
      const before = structuredClone(raw);
      assert.throws(() => normalizeState(raw), /pelivaihe/);
      assert.deepEqual(raw, before);
    }
  }
});

test('type changes clean incompatible form metadata; imports reject it without silently dropping saved fields', () => {
  const game = createGame();
  const save = event('changed', 'Torjunta', 'home', { concededGoalie: { status: 'known', number: '29' } });
  assert.equal(Object.hasOwn(validateEvent(save, game), 'concededGoalie'), false);
  const penalty = event('penalty', 'Jäähy', 'home', { concededGoalie: { status: 'unknown' }, phase: 'shootout' });
  const validated = validateEvent(penalty, game);
  assert.equal(Object.hasOwn(validated, 'concededGoalie'), false);
  assert.equal(Object.hasOwn(validated, 'phase'), false);
  for (const input of [save, penalty, event('old', 'Laukaus', 'home', { phase: 'regular' })]) {
    const raw = { ...game, events: [input] };
    const before = structuredClone(raw);
    assert.throws(() => normalizeState(raw));
    assert.deepEqual(raw, before);
  }
  const legacy = event('legacy', 'Muu tapahtuma', 'away', { custom: { note: 'Säilyy' } });
  assert.deepEqual(normalizeState({ ...game, events: [legacy] }).events[0], legacy);
});

test('explicit whole-match goalie correction reassigns only regular saves and goals against that side', () => {
  const game = setActiveGoalie(setActiveGoalie(createGame(), 'home', '31'), 'away', '29');
  game.roster.push({ n: '0', name: 'Nolla', team: 'home' });
  game.events = [
    event('save-known', 'Torjunta', 'home', { n: '31' }),
    event('save-unknown', 'Torjunta', 'home'),
    event('save-regular', 'Torjunta', 'home', { n: '35', phase: 'regular' }),
    event('goal-known', 'Maali', 'away', { n: '7', concededGoalie: { status: 'known', number: '31', note: 'Korjataan' } }),
    event('goal-unknown', 'Maali', 'away', { concededGoalie: { status: 'unknown' } }),
    event('goal-missing', 'Maali', 'away'),
    event('empty-net', 'Maali', 'away', { concededGoalie: { status: 'empty-net' } }),
    event('shootout-goal', 'Maali', 'away', { phase: 'shootout', concededGoalie: { status: 'known', number: '31' } }),
    event('shootout-save', 'Torjunta', 'home', { phase: 'shootout', n: '31' }),
    event('away-save', 'Torjunta', 'away', { n: '29' }),
    event('home-goal', 'Maali', 'home', { concededGoalie: { status: 'known', number: '29' } }),
    event('home-penalty', 'Jäähy', 'home', { n: '31', minutes: 2 }),
  ];
  game.archive = [{ ...snapshot(game), id: 'different-match' }];
  const before = structuredClone(game);
  const corrected = setMatchGoalie(game, 'home', 0);
  assert.deepEqual(corrected.events.slice(0, 3).map(item => item.n), ['0', '0', '0']);
  assert.deepEqual(corrected.events.slice(3, 6).map(item => item.concededGoalie.number), ['0', '0', '0']);
  assert.equal(corrected.events[3].concededGoalie.note, 'Korjataan');
  assert.deepEqual(corrected.events.slice(6), before.events.slice(6));
  assert.deepEqual(corrected.archive, before.archive);
  assert.deepEqual(corrected.events.map(item => item.id), before.events.map(item => item.id));
  assert.equal(getActiveGoalie(corrected, 'home'), '0');
  assert.equal(getActiveGoalie(corrected, 'away'), '29');
  assert.equal(corrected.roster.filter(player => player.team === 'home' && player.n === '0').length, 1);
  assert.equal(corrected.roster.find(player => player.team === 'home' && player.n === '0').name, 'Nolla');
  assert.deepEqual(score(corrected), score(game));
  assert.deepEqual(teamStats(corrected), teamStats(game));
  corrected.events[3].concededGoalie.note = 'Muutettu';
  corrected.archive[0].events[0].n = '9';
  assert.deepEqual(game, before);
});

test('whole-match correction is symmetric, adds a missing keeper, and rejects invalid input atomically', () => {
  const game = createGame();
  game.events = [event('home-goal', 'Maali', 'home'), event('away-save', 'Torjunta', 'away')];
  const before = structuredClone(game);
  const corrected = setMatchGoalie(game, 'away', '029');
  assert.deepEqual(corrected.events[0].concededGoalie, { status: 'known', number: '29' });
  assert.equal(corrected.events[1].n, '29');
  assert.deepEqual(corrected.roster, [{ n: '29', name: '', team: 'away' }]);
  for (const number of [undefined, null, '', '  ', -1, 100, false, '1e1']) {
    assert.throws(() => setMatchGoalie(game, 'away', number));
  }
  for (const side of ['', undefined, 'HOME', '__proto__']) {
    assert.throws(() => setMatchGoalie(game, side, '29'));
    assert.throws(() => goalieForGoal(game, side));
  }
  assert.deepEqual(game, before);
});

test('individual goal correction preserves legacy duplicate/self assists, times, and custom data', () => {
  const game = setActiveGoalie(createGame({ periodLength: 60 }), 'home', '31');
  game.events = [
    event('legacy-goal', 'Maali', 'away', {
      n: '7', assists: ['7', '8', '8'], time: 87.5, period: 4,
      concededGoalie: { status: 'known', number: '31', imported: { source: 'old-backup' } },
      detail: 'Alkuperäinen merkintä', custom: { flag: true },
    }),
    event('other-goal', 'Maali', 'home'),
  ];
  game.archive = [{ ...snapshot(game), id: 'archive-match' }];
  const before = structuredClone(game);
  assert.throws(() => validateEvent(game.events[0], game), 'the whole event intentionally fails strict new-entry validation');
  const assignment = { status: 'known', number: '000', correction: { note: 'Tarkistettu' } };
  const corrected = setEventGoalie(game, 'legacy-goal', assignment);
  const expected = structuredClone(before);
  expected.events[0].concededGoalie = {
    status: 'known', number: '0', imported: { source: 'old-backup' }, correction: { note: 'Tarkistettu' },
  };
  assert.deepEqual(corrected, expected);
  assert.deepEqual(setEventGoalie(corrected, 'legacy-goal', { status: 'unknown' }).events[0].concededGoalie, {
    status: 'unknown', imported: { source: 'old-backup' }, correction: { note: 'Tarkistettu' },
  });
  assert.deepEqual(setEventGoalie(corrected, 'legacy-goal', { status: 'empty-net' }).events[0].concededGoalie, {
    status: 'empty-net', imported: { source: 'old-backup' }, correction: { note: 'Tarkistettu' },
  });
  assignment.correction.note = 'Muutos';
  corrected.events[0].custom.flag = false;
  corrected.events[0].concededGoalie.imported.source = 'changed';
  assert.equal(corrected.events[0].concededGoalie.correction.note, 'Tarkistettu');
  assert.deepEqual(game, before);
});

test('individual save correction changes only its number and keeps the active keeper unchanged', () => {
  const game = setActiveGoalie(createGame({ periodLength: 60 }), 'away', '29');
  game.events = [event('legacy-save', 'Torjunta', 'away', {
    n: '', assists: ['7'], time: 87.5, phase: 'regular', extra: { note: 'Säilyy' },
  })];
  const before = structuredClone(game);
  const corrected = setEventGoalie(game, 'legacy-save', 0);
  assert.deepEqual(corrected, { ...before, events: [{ ...before.events[0], n: '0' }] });
  assert.equal(getActiveGoalie(corrected, 'away'), '29');
  const unknown = setEventGoalie(corrected, 'legacy-save', '');
  assert.deepEqual(unknown, before);
  assert.equal(setEventGoalie(game, 'legacy-save', '031').events[0].n, '31');
  assert.deepEqual(game, before);
});

test('individual correction rejects missing/ambiguous targets, shootouts, other types, and invalid assignments atomically', () => {
  const game = createGame();
  game.events = [
    event('goal', 'Maali', 'home'), event('save', 'Torjunta', 'away'),
    event('penalty', 'Jäähy', 'home'), event('legacy', 'Laukaus', 'home'),
    event('shootout-goal', 'Maali', 'home', { phase: 'shootout' }),
    event('shootout-save', 'Torjunta', 'away', { phase: 'shootout' }),
  ];
  const before = structuredClone(game);
  for (const id of [undefined, null, '', 'missing', 'penalty', 'legacy', 'shootout-goal', 'shootout-save']) {
    assert.throws(() => setEventGoalie(game, id, { status: 'known', number: '29' }));
  }
  for (const assignment of [undefined, null, '', '29', {}, { status: 'known', number: '' },
    { status: 'known', number: 100 }, { status: 'unknown', number: '29' }, { status: 'invalid' }]) {
    assert.throws(() => setEventGoalie(game, 'goal', assignment));
  }
  for (const assignment of [undefined, null, {}, { status: 'known', number: '29' }, false, -1, 100, '1e1']) {
    assert.throws(() => setEventGoalie(game, 'save', assignment));
  }
  const duplicate = { ...game, events: [game.events[0], structuredClone(game.events[0])] };
  const duplicateBefore = structuredClone(duplicate);
  assert.throws(() => setEventGoalie(duplicate, 'goal', { status: 'unknown' }));
  assert.deepEqual(duplicate, duplicateBefore);
  assert.deepEqual(game, before);
});

test('backups and archive reopening preserve attribution, shootouts, match day, and extra fields', () => {
  const game = setActiveGoalie(createGame(), 'away', '29');
  game.matchDay = '2026-12-12';
  game.custom = { label: 'Turnaus' };
  game.events = [
    event('known', 'Maali', 'home', { concededGoalie: { status: 'known', number: '29' } }),
    event('unknown', 'Maali', 'away', { concededGoalie: { status: 'unknown' } }),
    event('empty', 'Maali', 'away', { concededGoalie: { status: 'empty-net' } }),
    event('shootout', 'Torjunta', 'away', { phase: 'shootout', n: '29' }),
    event('legacy', 'Maali', 'home'),
  ];
  const before = structuredClone(game);
  const restored = normalizeState(JSON.parse(JSON.stringify(game)));
  const next = archiveAndNew(restored);
  assert.equal(Object.hasOwn(next, 'matchDay'), false);
  const opened = openArchive(normalizeState(JSON.parse(JSON.stringify(next))), game.id);
  assert.deepEqual(opened.events, before.events);
  assert.equal(opened.matchDay, game.matchDay);
  assert.deepEqual(opened.custom, game.custom);
  assert.deepEqual(opened.activeGoalies, game.activeGoalies);
  assert.equal(Object.hasOwn(opened.events[4], 'concededGoalie'), false);
  assert.deepEqual(game, before);
});

test('attribution validation messages follow all three supported languages', () => {
  const game = createGame();
  try {
    for (const [language, pattern] of [['fi', /maalivahdille/], ['en', /goalkeeper/], ['sv', /målvakt/]]) {
      setLanguage(language);
      assert.throws(() => setMatchGoalie(game, 'home', ''), pattern);
      assert.throws(() => validateEvent(event('bad', 'Maali', 'home', { concededGoalie: { status: 'known' } }), game), pattern);
    }
  } finally { setLanguage('fi'); }
});
