import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createGame, score, teamStats, elapsed, formatTime, goalieForGoal } from '../model.js';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
function sourceBetween(start, end) {
  const from = app.indexOf(start), to = app.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `Missing application boundary: ${start}`);
  return app.slice(from, to);
}
const renderSource = sourceBetween('function renderLive()', '\nfunction eventRow(');
const goalSource = sourceBetween('function beginEvent(', '\nfunction goalieLabel(');
const clickSource = sourceBetween("document.addEventListener('click',async event=>", "\ndocument.addEventListener('submit'");
const text = (value, fields = {}) => value.replace(/\{(\w+)\}/g, (_, key) => fields[key] ?? `{${key}}`);

function harness(game = createGame()) {
  const sheets = [], notices = [], hapticMarkup = [], callbacks = {};
  const sheet = { open: false };
  const context = {
    state: game, pending: null, viewAllEvents: false,
    score, teamStats, elapsed, formatTime, goalieForGoal, clone: structuredClone,
    tr: text, domainText: text, escapeHTML: value => String(value ?? ''),
    icon: name => `<svg data-icon="${name}"></svg>`, dateLabel: () => '12.12.2026',
    newButton: () => '', teamCrest: () => '', colorDot: () => '',
    displayTeam: (match, side) => match[side], teamLabel: side => side === 'home' ? 'Kotijoukkue' : 'Vierasjoukkue',
    teamStyle: () => '', eventRow: () => '', empty: () => '',
    directSaveButtons: () => '', penaltyTypes: [{ id: 'minor', label: '2 min' }],
    // Model iOS support explicitly: any requested overlay would intercept the
    // tap. Rendering Maali must not depend on this optional enhancement.
    tapHaptics: { enabled: true, markup(key) {
      hapticMarkup.push(key);
      return '<label data-tap-haptic="label"></label><input data-tap-haptic="switch" type="checkbox" switch>';
    } },
    openSheet(title, subtitle, body) { sheet.open = true; sheets.push({ title, subtitle, body }); },
    notify(message) { notices.push(message); },
    formError(message) { throw new Error(message); },
    $: id => id === 'sheet' ? sheet : null,
    document: { addEventListener(type, handler) { callbacks[type] = handler; } },
  };
  vm.createContext(context);
  vm.runInContext(`${renderSource}\n${goalSource}\n${clickSource}`, context);
  return { context, sheets, notices, hapticMarkup, callbacks };
}

test('Maali stays a native button even when iOS switch haptics are available', () => {
  const h = harness();
  const markup = vm.runInContext('renderLive()', h.context);
  const goal = markup.match(/<button\b[^>]*data-type="Maali"[^>]*>[\s\S]*?<\/button>/)?.[0];
  assert.ok(goal, 'the visible Maali button is present');
  assert.match(goal, /type="button"/);
  assert.match(goal, /data-action="event"/);
  assert.doesNotMatch(goal, /data-haptic-button|data-tap-haptic|<label\b|<input\b/);
  assert.equal(h.hapticMarkup.includes('goal-open'), false);
});

test('one native Maali tap opens team selection without a haptic callback, for button, text and icon taps', async () => {
  for (const phase of ['ready', 'paused', 'running', 'period-ended']) {
    for (const target of ['button', 'text', 'icon']) {
      const game = createGame({ home: 'EKS Blue', away: 'EVU', periodLength: 900 });
      if (phase === 'paused' || phase === 'running') game.seconds = 60;
      if (phase === 'running') game.start = Date.now();
      if (phase === 'period-ended') game.seconds = game.periodLength;
      const h = harness(game);
      const before = structuredClone(game);
      const button = { disabled: false, dataset: { action: 'event', type: 'Maali' } };
      button.closest = selector => selector === '[data-action]' ? button : null;
      const element = target === 'button' ? button : { closest: button.closest };
      await h.callbacks.click({ target: element, isTrusted: true, pointerType: 'touch' });
      assert.equal(h.sheets.length, 1, `${phase}/${target}: opens exactly once`);
      assert.equal(h.sheets[0].title, 'Maali');
      assert.match(h.sheets[0].body, /Kumpi joukkue teki maalin\?/);
      assert.match(h.sheets[0].body, /EKS Blue/);
      assert.match(h.sheets[0].body, /EVU/);
      assert.equal(h.context.pending.type, 'Maali');
      assert.equal(h.context.pending.team, '');
      assert.equal(h.hapticMarkup.length, 0, 'opening does not call optional native-switch feedback');
      assert.deepEqual(game, before, 'opening the sheet never saves or changes a match');
    }
  }
});

test('finished games retain their explicit reopen instruction instead of starting another goal', async () => {
  const game = { ...createGame(), finished: true };
  const h = harness(game);
  const button = { disabled: false, dataset: { action: 'event', type: 'Maali' }, closest() { return this; } };
  await h.callbacks.click({ target: button });
  assert.equal(h.sheets.length, 0);
  assert.deepEqual(h.notices, ['Jatka ottelua ennen uuden tapahtuman kirjaamista.']);
  assert.equal(h.context.pending, null);
});
