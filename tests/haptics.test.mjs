import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { confirmEventSaved } from '../haptics.js';
import { createGame, normalizeNumber, recordSave, validateEvent } from '../model.js';

function feedbackEnvironment({ reducedMotion = false, vibrate } = {}) {
  const vibrations = [], queries = [], animations = [];
  const targets = new Map(['.quick-save[data-team="home"]', '.quick-save[data-team="away"]', '.scoreboard'].map(selector => [selector, {
    animate(keyframes, options) {
      const animation = {
        selector, keyframes, options, cancellations: 0,
        cancel() { this.cancellations++; this.oncancel?.(); },
      };
      animations.push(animation);
      return animation;
    },
  }]));
  const environment = {
    navigator: {
      vibrate(pattern) {
        assert.equal(this, environment.navigator, 'native API keeps its navigator receiver');
        vibrations.push(pattern);
        return vibrate ? vibrate(pattern) : true;
      },
    },
    matchMedia(query) {
      assert.equal(query, '(prefers-reduced-motion: reduce)');
      return { matches: reducedMotion };
    },
    document: { querySelector(selector) { queries.push(selector); return targets.get(selector); } },
  };
  return { environment, vibrations, queries, animations, targets };
}

test('confirmed saves and goals use distinct vibration patterns and the correct stable visual target', () => {
  const fixture = feedbackEnvironment();
  for (const event of [
    { type: 'Torjunta', team: 'home' },
    { type: 'Torjunta', team: 'away' },
    { type: 'Maali', team: 'away' },
  ]) confirmEventSaved(event, fixture.environment);
  assert.deepEqual(fixture.vibrations, [20, 20, [25, 50, 35]]);
  assert.deepEqual(fixture.animations.map(item => item.selector), [
    '.quick-save[data-team="home"]', '.quick-save[data-team="away"]', '.scoreboard',
  ]);
  for (const animation of fixture.animations) {
    assert.ok(animation.options.duration > 0);
    for (const frame of animation.keyframes) {
      assert.ok(Object.keys(frame).every(key => ['boxShadow', 'offset'].includes(key)), 'feedback must not animate control size or position');
      assert.match(frame.boxShadow, /^inset /);
    }
  }
});

test('unsupported, declined, or throwing vibration APIs preserve independent visual feedback', () => {
  for (const mode of ['missing-navigator', 'missing-api', 'declined', 'throws', 'getter-throws']) {
    const fixture = feedbackEnvironment({ vibrate: () => {
      if (mode === 'throws') throw new Error('device unavailable');
      return false;
    } });
    if (mode === 'missing-navigator') delete fixture.environment.navigator;
    if (mode === 'missing-api') fixture.environment.navigator = {};
    if (mode === 'getter-throws') Object.defineProperty(fixture.environment, 'navigator', { get() { throw new Error('access blocked'); } });
    assert.doesNotThrow(() => confirmEventSaved({ type: 'Torjunta', team: 'home' }, fixture.environment), mode);
    assert.equal(fixture.animations.length, 1, `${mode}: visual confirmation still runs`);
  }
});

test('reduced-motion preference skips the highlight while hardware feedback remains optional', () => {
  const fixture = feedbackEnvironment({ reducedMotion: true });
  confirmEventSaved({ type: 'Maali', team: 'home' }, fixture.environment);
  assert.deepEqual(fixture.vibrations, [[25, 50, 35]]);
  assert.deepEqual(fixture.queries, []);
  assert.deepEqual(fixture.animations, []);
});

test('missing or failing animation capabilities never interrupt saved-event feedback', () => {
  for (const mode of ['missing-document', 'missing-target', 'missing-animate', 'throws']) {
    const fixture = feedbackEnvironment();
    if (mode === 'missing-document') delete fixture.environment.document;
    if (mode === 'missing-target') fixture.targets.clear();
    if (mode === 'missing-animate') fixture.targets.set('.scoreboard', {});
    if (mode === 'throws') fixture.targets.set('.scoreboard', { animate() { throw new Error('animation unavailable'); } });
    assert.doesNotThrow(() => confirmEventSaved({ type: 'Maali', team: 'home' }, fixture.environment), mode);
    assert.deepEqual(fixture.vibrations, [[25, 50, 35]]);
  }
  assert.doesNotThrow(() => confirmEventSaved({ type: 'Maali', team: 'home' }, {}));
});

test('repeated feedback replaces only the same target animation and stale callbacks cannot clear a newer animation', () => {
  const fixture = feedbackEnvironment();
  const homeSave = { type: 'Torjunta', team: 'home' };
  confirmEventSaved(homeSave, fixture.environment);
  const first = fixture.animations[0];
  confirmEventSaved(homeSave, fixture.environment);
  const second = fixture.animations[1];
  assert.equal(first.cancellations, 1);
  confirmEventSaved({ type: 'Torjunta', team: 'away' }, fixture.environment);
  assert.equal(second.cancellations, 0, 'the other team does not cancel this confirmation');
  first.onfinish();
  confirmEventSaved(homeSave, fixture.environment);
  const third = fixture.animations[3];
  assert.equal(second.cancellations, 1, 'a stale callback must not remove the replacement from tracking');
  third.onfinish();
  confirmEventSaved(homeSave, fixture.environment);
  const fourth = fixture.animations[4];
  assert.equal(third.cancellations, 0, 'finished animations are released');
  fourth.cancel();
  confirmEventSaved(homeSave, fixture.environment);
  assert.equal(fourth.cancellations, 1, 'already canceled animations are released');
});

test('penalties, legacy shot attempts and absent events do not vibrate or animate', () => {
  const fixture = feedbackEnvironment();
  for (const event of [undefined, null, {}, { type: 'Jäähy', team: 'home' }, { type: 'Laukaus', team: 'away' }]) {
    assert.doesNotThrow(() => confirmEventSaved(event, fixture.environment));
  }
  assert.deepEqual(fixture.vibrations, []);
  assert.deepEqual(fixture.queries, []);
  assert.deepEqual(fixture.animations, []);
});

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
function actualFunction(start, end) {
  const from = app.indexOf(start), to = app.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `Missing application source boundary: ${start}`);
  return app.slice(from, to);
}
const commitSource = actualFunction('function commitQuickSave(', '\nfunction pickPlayer(');
const submitSource = actualFunction('function parseTime(', '\nconst ROSTER_CACHE=');
const attributionSource = actualFunction('function readGoalAttribution(', '\nfunction refreshGoalieSummary(');
const closeSource = actualFunction('function closeSheet(', '\nfunction formError(');

function commitHarness({ type = 'Maali', persistSucceeds = true, conflict = false } = {}) {
  const feedback = feedbackEnvironment();
  const calls = [], confirmed = [];
  const fields = {
    'manual-number': { value: '' }, 'manual-assist': { value: '' },
    'event-time': { value: '00:05' }, 'event-period': { value: '1' },
    sheet: { close() { calls.push('close'); } },
  };
  const context = {
    state: createGame(),
    pending: { type, team: 'home', n: '15', assists: [], time: 5, period: 1, minutes: 2 },
    externalConflict: conflict, sheetToken: 0, goalieSelection: null, editingPlayer: null,
    confirmAction: null, exportRequest: null, sharedMatchURL: null, posterURL: null, posterBlob: null,
    clone: structuredClone, recordSave, normalizeNumber, validateEvent,
    $: id => fields[id], tr: text => text,
    captureFeedbackDraft() {}, adoptExternal() {},
    displayTeam: (game, side) => game[side], jerseyName: number => `#${number}`,
    persist(next) {
      calls.push('persist');
      if (!persistSucceeds) return false;
      context.state = next;
      return true;
    },
    render() { calls.push('render'); },
    confirmEventSaved(event) {
      calls.push('feedback');
      assert.ok(context.state.events.some(saved => saved.id === event.id), 'confirmation refers to an already persisted event');
      confirmed.push(structuredClone(event));
      confirmEventSaved(event, feedback.environment);
    },
    notify() { calls.push('notify'); },
    formError() { calls.push('error'); },
  };
  const api = vm.runInNewContext(`${attributionSource}\n${closeSource}\n${commitSource}\n${submitSource}\n({ commitQuickSave, submitEvent, closeSheet })`, context);
  return { api, context, calls, confirmed, fields, feedback };
}

test('actual quick-save and event-form paths confirm exactly once after persistence and rendering', () => {
  for (const path of ['quick-save', 'goal-form', 'save-form']) {
    const fixture = commitHarness({ type: path === 'save-form' ? 'Torjunta' : 'Maali' });
    if (path === 'quick-save') fixture.api.commitQuickSave({ _gameId: fixture.context.state.id, team: 'away', time: 12, period: 1 });
    else fixture.api.submitEvent();
    assert.deepEqual(fixture.calls, ['persist', 'close', 'render', 'feedback', 'notify'], path);
    assert.equal(fixture.context.state.events.length, 1, path);
    assert.equal(fixture.confirmed.length, 1, path);
    assert.deepEqual(fixture.confirmed[0], fixture.context.state.events[0], path);
    assert.equal(fixture.feedback.vibrations.length, 1, path);
    assert.equal(fixture.feedback.animations.length, 1, path);
  }
});

test('failed persistence or a competing-tab conflict never produces success feedback', () => {
  for (const path of ['quick-save', 'goal-form']) for (const conflict of [false, true]) {
    const fixture = commitHarness({ persistSucceeds: false, conflict });
    const before = structuredClone(fixture.context.state);
    if (path === 'quick-save') fixture.api.commitQuickSave({ _gameId: before.id, team: 'home', time: 12, period: 1 });
    else fixture.api.submitEvent();
    assert.deepEqual(fixture.context.state, before);
    assert.deepEqual(fixture.calls, conflict ? ['persist'] : ['persist', 'error']);
    assert.deepEqual(fixture.confirmed, []);
    assert.deepEqual(fixture.feedback.vibrations, []);
    assert.deepEqual(fixture.feedback.animations, []);
  }
});

test('validation failure, stale save input and canceled event forms produce no success feedback', () => {
  const invalid = commitHarness();
  invalid.fields['manual-number'].value = '100';
  assert.throws(() => invalid.api.submitEvent());
  assert.deepEqual(invalid.calls, []);
  const stale = commitHarness();
  assert.throws(() => stale.api.commitQuickSave({ _gameId: 'another-game', team: 'home', time: 12, period: 1 }));
  assert.deepEqual(stale.calls, []);
  const canceled = commitHarness();
  canceled.api.closeSheet();
  assert.equal(canceled.context.pending, null);
  assert.deepEqual(canceled.calls, ['close']);
  for (const fixture of [invalid, stale, canceled]) {
    assert.equal(fixture.context.state.events.length, 0);
    assert.deepEqual(fixture.confirmed, []);
    assert.deepEqual(fixture.feedback.vibrations, []);
    assert.deepEqual(fixture.feedback.animations, []);
  }
});

test('an actual penalty commit persists and announces success without goal or save effects', () => {
  const fixture = commitHarness({ type: 'Jäähy' });
  fixture.api.submitEvent();
  assert.equal(fixture.context.state.events[0].type, 'Jäähy');
  assert.equal(fixture.calls.at(-1), 'notify');
  assert.deepEqual(fixture.feedback.vibrations, []);
  assert.deepEqual(fixture.feedback.animations, []);
});
