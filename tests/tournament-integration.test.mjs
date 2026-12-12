import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, normalizeState, snapshot, archiveAndNew, openArchive,
  setActiveGoalie, recordSave, goalieForGoal, setMatchGoalie, validateEvent,
} from '../model.js';
import { dayGroups, suggestedSide, tournamentStats } from '../tournament.js';

const DAY = '2026-12-12';
const NOW = Date.parse('2026-12-12T10:00:00Z');

function fixture(side = 'home') {
  const game = createGame(side === 'home'
    ? { home: 'EKS Blue', away: 'GrIFK' }
    : { home: 'EVU', away: 'EKS Blue' });
  game.matchDay = DAY;
  game.date = `${DAY}T08:00:00.000Z`;
  game.rosterPreset = { id: 'blue', side };
  game.roster = [
    { n: '15', name: 'Haho', team: side },
    { n: '29', name: 'Mikkola', team: side },
    { n: '61', name: 'Koponen', team: side },
  ];
  return game;
}

function appendGoal(game, side, n, extra = {}) {
  const next = structuredClone(game);
  next.events.push(validateEvent({
    type: 'Maali', team: side, n, assists: [], time: 30, period: 1, ...extra,
  }, game));
  return next;
}

function summary(state) {
  const games = dayGroups(state).find(group => group.day === DAY)?.games || [];
  return tournamentStats(games.map(game => ({ game, side: suggestedSide(game) })));
}

test('recorded goalie snapshots survive a change, JSON restore, archiving, and reopening', () => {
  let first = setActiveGoalie(fixture(), 'home', '29');
  first = recordSave(first, { team: 'home', time: 10, period: 1 });
  const capturedKeeper = goalieForGoal(first, 'away');
  first = setActiveGoalie(first, 'home', '61');
  first = appendGoal(first, 'away', '8', { concededGoalie: capturedKeeper });
  first = appendGoal(first, 'home', '15');
  first.finished = true;

  let second = { ...fixture('away'), archive: archiveAndNew(first, NOW).archive };
  second = setActiveGoalie(second, 'away', '29');
  second = recordSave(second, { team: 'away', time: 10, period: 1 });
  second = recordSave(second, { team: 'away', time: 20, period: 1 });
  second = appendGoal(second, 'away', '15');
  second.finished = true;

  const restored = normalizeState(JSON.parse(JSON.stringify(second)));
  const before = summary(restored);
  assert.equal(before.totals.matches, 2);
  assert.equal(before.players.find(player => player.n === '15').goals, 2);
  assert.equal(before.goalies.find(goalie => goalie.n === '29').savePercentage, 75);
  assert.equal(before.goalies.find(goalie => goalie.n === '61').shotsAgainst, 0);
  assert.equal(before.goalies.find(goalie => goalie.n === '61').savePercentage, null);
  assert.equal(restored.archive[0].events.find(event => event.team === 'away').concededGoalie.number, '29');

  const reopened = openArchive(restored, first.id, NOW);
  const after = summary(reopened);
  assert.equal(reopened.id, first.id);
  assert.deepEqual(reopened.archive.map(game => game.id), [second.id]);
  assert.deepEqual(after.totals, before.totals);
  assert.deepEqual(after.players, before.players);
  assert.deepEqual(after.goalies, before.goalies);
  assert.deepEqual(after.issues, before.issues);
});

test('explicit whole-match correction restores an old percentage while preserving empty net and shootout', () => {
  let legacy = fixture();
  legacy = recordSave(legacy, { team: 'home', time: 10 });
  legacy = appendGoal(legacy, 'away', '8');
  legacy = appendGoal(legacy, 'away', '8', { concededGoalie: { status: 'empty-net' } });
  legacy = appendGoal(legacy, 'away', '8', { phase: 'shootout', concededGoalie: { status: 'known', number: '61' } });
  legacy = setActiveGoalie(legacy, 'home', '29');
  const original = JSON.parse(JSON.stringify(legacy));
  const before = summary(normalizeState(original));
  assert.equal(before.issues.unknownSaves, 1);
  assert.equal(before.issues.unknownGoalsAgainst, 1);
  assert.equal(before.goalies.find(goalie => goalie.n === '29').savePercentage, null);

  const corrected = normalizeState(JSON.parse(JSON.stringify(setMatchGoalie(legacy, 'home', '29'))));
  const after = summary(corrected);
  const keeper = after.goalies.find(goalie => goalie.n === '29');
  assert.deepEqual([keeper.saves, keeper.goalsAgainst, keeper.savePercentage, keeper.complete], [1, 1, 50, true]);
  assert.equal(after.issues.unknownSaves, 0);
  assert.equal(after.issues.unknownGoalsAgainst, 0);
  assert.equal(after.totals.goalsAgainst, 3);
  assert.deepEqual(corrected.events[2].concededGoalie, { status: 'empty-net' });
  assert.deepEqual(corrected.events[3].concededGoalie, { status: 'known', number: '61' });
  assert.deepEqual(legacy, original, 'correction must leave the original historical match untouched');
});

test('correcting an archived match changes its summary once and leaves the active match intact', () => {
  let first = fixture();
  first = recordSave(first, { team: 'home', time: 10 });
  first = appendGoal(first, 'away', '8');
  first.finished = true;
  const second = { ...fixture('away'), archive: archiveAndNew(first, NOW).archive };
  const unchangedActive = snapshot(second, NOW);
  const corrected = structuredClone(second);
  corrected.archive[0] = setMatchGoalie(corrected.archive[0], 'home', '29');
  const restored = normalizeState(JSON.parse(JSON.stringify(corrected)));
  assert.deepEqual(snapshot(restored, NOW), unchangedActive);
  const stats = summary(restored);
  assert.equal(stats.totals.matches, 2);
  assert.equal(stats.goalies.find(goalie => goalie.n === '29').savePercentage, 50);
  assert.equal(stats.issues.unknownGoalsAgainst, 0);
});

test('backup migration cannot double-count an exact archived copy after regenerating IDs', () => {
  let original = appendGoal(fixture(), 'home', '15');
  original = recordSave(setActiveGoalie(original, 'home', '29'), { team: 'home', time: 10 });
  original.archive = [snapshot(original, NOW)];
  const restored = normalizeState(JSON.parse(JSON.stringify(original)));
  assert.notEqual(restored.archive[0].id, restored.id, 'migration regenerated the colliding match ID');
  assert.equal(restored.archive[0].originalId, restored.id);
  assert.notEqual(restored.archive[0].events[0].id, restored.events[0].id, 'event IDs were also regenerated');
  const before = structuredClone(restored);
  const stats = summary(restored);
  assert.equal(dayGroups(restored).flatMap(group => group.games).length, 1);
  assert.equal(stats.totals.matches, 1);
  assert.equal(stats.totals.goalsFor, 1);
  assert.equal(stats.totals.saves, 1);
  assert.equal(stats.issues.duplicateMatches, 0);
  const directlySelected = tournamentStats([
    { game: restored, side: 'home' }, { game: restored.archive[0], side: 'home' },
  ]);
  assert.equal(directlySelected.totals.matches, 1, 'direct selections receive the same duplicate protection');
  assert.deepEqual(restored, before);
});

test('different imported versions remain reviewable and count a warning until one is deselected', () => {
  let original = appendGoal(fixture(), 'home', '15');
  const older = snapshot(original, NOW);
  original = appendGoal(original, 'home', '15');
  original.archive = [older];
  const restored = normalizeState(JSON.parse(JSON.stringify(original)));
  const games = dayGroups(restored).flatMap(group => group.games);
  assert.equal(games.length, 2, 'never guess which differing version the user wants');
  const both = summary(restored);
  assert.equal(both.issues.duplicateMatches, 1);
  assert.equal(both.totals.matches, 2);
  const chosen = tournamentStats([{ game: restored, side: 'home' }]);
  assert.equal(chosen.issues.duplicateMatches, 0);
  assert.equal(chosen.totals.goalsFor, 2);
});

test('two independent matches with identical contents are not collapsed without a shared ID family', () => {
  const first = appendGoal(fixture(), 'home', '15');
  const second = appendGoal(fixture(), 'home', '15');
  second.archive = [snapshot(first, NOW)];
  const restored = normalizeState(JSON.parse(JSON.stringify(second)));
  const stats = summary(restored);
  assert.equal(stats.totals.matches, 2);
  assert.equal(stats.totals.goalsFor, 2);
  assert.equal(stats.issues.duplicateMatches, 0);
});
