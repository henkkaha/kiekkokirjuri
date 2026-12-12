import test from 'node:test';
import assert from 'node:assert/strict';
import { createTapHaptics } from '../tap-haptics.js';

function fixture({ switchSupported = true, touchPoints = 1, vibrate, submit = false } = {}) {
  const nodes = new Map(), listeners = new Map(), timers = new Map();
  let timerNumber = 0, actions = 0, submissions = 0, buttonClicks = 0, nativeTaps = 0;
  class Node {
    constructor(tag, attrs = {}, parent = null) {
      this.tagName = tag.toUpperCase(); this.attrs = attrs; this.parentElement = parent;
      this.isConnected = true; this.disabled = false;
      if (attrs.id) nodes.set(attrs.id, this);
    }
    get id() { return this.attrs.id || ''; }
    getAttribute(name) { return this.attrs[name] ?? null; }
    closest(selector) {
      if (selector === '[data-tap-haptic]' && this.attrs['data-tap-haptic']) return this;
      if (selector === 'button[data-haptic-button]' && this.tagName === 'BUTTON' && 'data-haptic-button' in this.attrs) return this;
      return this.parentElement?.closest(selector) || null;
    }
    click() { throw new Error('JavaScript must never click a label or switch'); }
  }
  const document = {
    createElement(tag) { const node = new Node(tag); if (switchSupported && tag === 'input') node.switch = false; return node; },
    getElementById(id) { return nodes.get(id) || null; },
    addEventListener(type, handler, options) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ handler, options });
    },
    removeEventListener(type, handler, options) {
      listeners.set(type, (listeners.get(type) || []).filter(entry => entry.handler !== handler || entry.options !== options));
    },
  };
  const environment = {
    document, navigator: { maxTouchPoints: touchPoints, vibrate },
    addEventListener: document.addEventListener,
    removeEventListener: document.removeEventListener,
    setTimeout(fn) { const id = ++timerNumber; timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  const helper = createTapHaptics(environment);
  const button = new Node('button', { 'data-haptic-button': '' });
  const markup = helper.markup('save-home');
  const id = markup.match(/for="([^"]+)"/)?.[1] || 'unsupported';
  const label = new Node('label', { for: id, 'data-tap-haptic': 'label' }, button);
  const input = new Node('input', { id, 'data-tap-haptic': 'switch' }, button);
  const outside = new Node('div');
  const events = [];
  function emit(type, target, values = {}) {
    const event = {
      type, target, isTrusted: true, defaultPrevented: false, stopped: false, preventions: 0,
      pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: 30, clientY: 40,
      stopPropagation() { this.stopped = true; },
      preventDefault() { this.defaultPrevented = true; this.preventions++; },
      ...values,
    };
    events.push(event);
    for (const { handler } of [...(listeners.get(type) || [])]) handler(event);
    return event;
  }
  function click(target, values = {}) {
    // Model the browser's trusted default activation of the associated switch.
    // This is distinct from JS input.click(), which deliberately throws above.
    if (target === input && values.isTrusted !== false) nativeTaps++;
    const event = emit('click', target, values);
    if (!event.stopped && target.closest('button[data-haptic-button]') === button && !button.disabled) actions++;
    if (target === label && !event.defaultPrevented) click(input, { isTrusted: event.isTrusted });
    if (target === button && !event.defaultPrevented && !button.disabled && submit) submissions++;
    return event;
  }
  button.click = () => { if (!button.disabled) { buttonClicks++; click(button, { isTrusted: false }); } };
  function tap(values = {}) {
    emit('pointerdown', label, values);
    emit('pointerup', label, values);
    return click(label, values);
  }
  return { helper, document, environment, listeners, timers, button, label, input, outside, markup, events, emit, click, tap,
    result: () => ({ actions, submissions, buttonClicks, nativeTaps }),
    replaceInput() { return new Node('input', { id, 'data-tap-haptic': 'switch' }, button); },
    flushTimers() { for (const [id, fn] of [...timers]) { timers.delete(id); fn(); } },
  };
}

test('switch support, touch capability and absence of Vibration API determine enhancement without user-agent sniffing', () => {
  const supported = fixture();
  assert.equal(supported.helper.enabled, true);
  assert.ok(supported.markup);
  for (const options of [{ switchSupported: false }, { touchPoints: 0 }, { vibrate() {} }]) {
    const f = fixture(options);
    assert.equal(f.helper.enabled, false);
    assert.equal(f.markup, '');
    assert.equal(f.listeners.size, 0);
  }
  assert.equal(createTapHaptics({}).enabled, false);
  assert.equal(createTapHaptics({ get navigator() { throw new Error('restricted'); } }).enabled, false);
});

test('decorative markup has stable isolated IDs and cannot inject a key into HTML or add a form field name', () => {
  const f = fixture();
  assert.equal(f.helper.markup('save-home'), f.markup);
  const other = f.helper.markup('\" onfocus=\"bad <script>');
  assert.notEqual(other, f.markup);
  assert.doesNotMatch(other, /bad|script|onfocus/);
  assert.match(other, /tabindex="-1"/);
  assert.match(other, /aria-hidden="true"/);
  assert.doesNotMatch(other, /\sname=/);
  assert.notEqual(fixture().markup, f.markup, 'helper instances cannot share control IDs');
});

test('a trusted label tap forwards the ordinary button exactly once and leaves native switch activation uncanceled', () => {
  const f = fixture();
  const event = f.tap();
  assert.equal(event.defaultPrevented, false);
  assert.equal(event.stopped, true);
  assert.deepEqual(f.result(), { actions: 1, submissions: 0, buttonClicks: 1, nativeTaps: 1 });
  assert.equal(f.timers.size, 0);
  f.click(f.input);
  assert.equal(f.result().actions, 1, 'a duplicate or unrelated switch activation cannot record another event');
  f.tap();
  assert.equal(f.result().actions, 2, 'the next real tap remains usable');
});

test('forwarding preserves native submit-button action and ordinary keyboard activation', () => {
  const f = fixture({ submit: true });
  f.tap();
  assert.equal(f.result().submissions, 1);
  f.click(f.button, { detail: 0 });
  assert.deepEqual(f.result(), { actions: 2, submissions: 2, buttonClicks: 1, nativeTaps: 1 });
});

test('untrusted, prevented, disabled and disconnected decorative clicks never record or forward a native switch', () => {
  for (const mode of ['untrusted', 'prevented', 'disabled', 'aria-disabled', 'input-disabled', 'disconnected', 'input-disconnected']) {
    const f = fixture();
    if (mode === 'disabled') f.button.disabled = true;
    if (mode === 'aria-disabled') f.button.attrs['aria-disabled'] = 'true';
    if (mode === 'input-disabled') f.input.disabled = true;
    if (mode === 'disconnected') f.button.isConnected = false;
    if (mode === 'input-disconnected') f.input.isConnected = false;
    f.click(f.label, { isTrusted: mode !== 'untrusted', defaultPrevented: mode === 'prevented' });
    assert.deepEqual(f.result(), { actions: 0, submissions: 0, buttonClicks: 0, nativeTaps: 0 }, mode);
  }
});

test('untrusted or canceled forwarded switch events never reach the button', () => {
  for (const mode of ['untrusted', 'prevented', 'disabled-after-label']) {
    const f = fixture();
    f.emit('click', f.label);
    if (mode === 'disabled-after-label') f.button.disabled = true;
    f.click(f.input, { isTrusted: mode !== 'untrusted', defaultPrevented: mode === 'prevented' });
    assert.equal(f.result().actions, 0, mode);
    assert.equal(f.result().buttonClicks, 0, mode);
  }
});

test('a real label tap still activates once when native switch forwarding is absent, and a late switch event is ignored', () => {
  const f = fixture({ submit: true });
  f.emit('pointerdown', f.label);
  f.emit('pointerup', f.label);
  f.emit('click', f.label); // Simulate an engine omitting the label default action.
  assert.equal(f.result().actions, 0);
  f.flushTimers();
  assert.deepEqual(f.result(), { actions: 1, submissions: 1, buttonClicks: 1, nativeTaps: 0 });
  f.click(f.input);
  f.flushTimers();
  assert.equal(f.result().actions, 1, 'a late native event cannot consume the action twice');
  assert.equal(f.result().submissions, 1);
});

test('an unusable switch event cannot swallow a pending real label tap or activate a button on its own', () => {
  for (const invalidEvent of [{ isTrusted: false }, { defaultPrevented: true }]) {
    const f = fixture();
    f.emit('click', f.label);
    f.click(f.input, invalidEvent);
    assert.equal(f.result().actions, 0, 'the unusable event itself must not invoke the action');
    assert.equal(f.timers.size, 1, 'keep the legitimate label tap fallback available');
    f.flushTimers();
    assert.equal(f.result().actions, 1, 'fallback preserves the real user action');
    f.click(f.input);
    assert.equal(f.result().actions, 1, 'late native forwarding cannot repeat the action');

    const standalone = fixture();
    standalone.click(standalone.input, invalidEvent);
    standalone.flushTimers();
    assert.equal(standalone.result().actions, 0, 'without a real label tap there is no fallback');
  }
});

test('deferred fallback rechecks connection, input identity, owner, enabled state and gesture cancellation', () => {
  for (const mode of ['disabled', 'aria-disabled', 'input-disabled', 'button-removed', 'label-removed',
    'input-removed', 'input-replaced', 'input-reparented', 'label-reparented', 'move', 'cancel']) {
    const f = fixture();
    f.emit('pointerdown', f.label);
    f.emit('click', f.label);
    if (mode === 'disabled') f.button.disabled = true;
    if (mode === 'aria-disabled') f.button.attrs['aria-disabled'] = 'true';
    if (mode === 'input-disabled') f.input.disabled = true;
    if (mode === 'button-removed') f.button.isConnected = false;
    if (mode === 'label-removed') f.label.isConnected = false;
    if (mode === 'input-removed') f.input.isConnected = false;
    if (mode === 'input-replaced') f.replaceInput();
    if (mode === 'input-reparented') f.input.parentElement = f.outside;
    if (mode === 'label-reparented') f.label.parentElement = f.outside;
    if (mode === 'move') f.emit('pointermove', f.outside, { clientY: 100 });
    if (mode === 'cancel') f.emit('pointercancel', f.label);
    f.flushTimers();
    assert.equal(f.result().actions, 0, mode);
    assert.equal(f.result().buttonClicks, 0, mode);
    assert.equal(f.result().nativeTaps, 0, mode);
    assert.equal(f.timers.size, 0, mode);
  }
});

test('drag and pointer cancellation block accidental records without canceling browser pan events', () => {
  for (const mode of ['drag', 'cancel', 'release-far-away']) {
    const f = fixture();
    f.emit('pointerdown', f.label);
    if (mode === 'drag') f.emit('pointermove', f.outside, { clientY: 90 });
    if (mode === 'cancel') f.emit('pointercancel', f.label);
    else f.emit('pointerup', f.outside, { clientY: mode === 'release-far-away' ? 100 : 40 });
    const click = f.click(f.label);
    assert.equal(click.defaultPrevented, true, mode);
    assert.equal(f.result().actions, 0, mode);
    assert.equal(f.result().nativeTaps, 0, mode);
    assert.ok(f.events.filter(e => e.type.startsWith('pointer')).every(e => e.preventions === 0));
    f.tap();
    assert.equal(f.result().actions, 1, `${mode}: a new normal tap recovers`);
  }
});

test('multitouch, secondary pointer and pinch starts are ignored without blocking scrolling', () => {
  for (const mode of ['second-pointer', 'secondary', 'touch-pinch']) {
    const f = fixture();
    f.emit('pointerdown', f.label, { isPrimary: mode !== 'secondary' });
    if (mode === 'second-pointer') f.emit('pointerdown', f.outside, { pointerId: 2, isPrimary: false });
    if (mode === 'touch-pinch') f.emit('touchstart', f.outside, { touches: [{}, {}] });
    f.emit('pointerup', f.label);
    f.click(f.label);
    assert.equal(f.result().actions, 0, mode);
    assert.ok(f.events.filter(e => e.type !== 'click').every(e => e.preventions === 0));
  }
});

test('a fresh primary touch recovers after clock input or native UI loses a pointer end', () => {
  for (const previousTarget of ['clock-input', 'haptic-label']) {
    const f = fixture();
    // A native keyboard/dialog handoff can leave no up/cancel in this document.
    // A later primary touch is a new sequence, not a simultaneous second finger.
    f.emit('pointerdown', previousTarget === 'clock-input' ? f.outside : f.label, {
      pointerId: 10, pointerType: 'touch', isPrimary: true,
    });
    f.tap({ pointerId: 11, pointerType: 'touch', isPrimary: true });
    f.tap({ pointerId: 12, pointerType: 'touch', isPrimary: true });
    assert.equal(f.result().actions, 2, previousTarget);
    assert.equal(f.result().nativeTaps, 2, previousTarget);
  }
});

test('lost-pointer recovery retains real secondary touches and other active pointer types', () => {
  for (const mode of ['secondary-touch', 'other-pointer-type']) {
    const f = fixture();
    f.emit('pointerdown', f.outside, {
      pointerId: 20, pointerType: mode === 'other-pointer-type' ? 'pen' : 'touch', isPrimary: true,
    });
    f.tap({ pointerId: 21, pointerType: 'touch', isPrimary: mode !== 'secondary-touch' });
    assert.equal(f.result().actions, 0, mode);
    f.emit('pointerup', f.outside, { pointerId: 20, pointerType: mode === 'other-pointer-type' ? 'pen' : 'touch' });
    f.tap({ pointerId: 22, pointerType: 'touch', isPrimary: true });
    assert.equal(f.result().actions, 1, `${mode}: next primary sequence recovers`);
  }
});

test('blur and hidden-page transitions clear interrupted pointers and pending tap callbacks', () => {
  for (const lifecycle of ['blur', 'visibilitychange']) {
    const f = fixture();
    f.emit('pointerdown', f.label, { pointerId: 30 });
    f.emit('click', f.label); // Awaiting optional switch forwarding/fallback.
    assert.equal(f.timers.size, 1);
    f.document.visibilityState = 'hidden';
    f.emit(lifecycle, lifecycle === 'blur' ? f.environment : f.outside);
    f.flushTimers();
    assert.equal(f.result().actions, 0, `${lifecycle}: stale delayed action canceled`);
    f.document.visibilityState = 'visible';
    f.tap({ pointerId: 31 });
    assert.equal(f.result().actions, 1, `${lifecycle}: new tap remains usable`);
  }
});

test('ordinary input blur does not erase the guard for an ongoing drag', () => {
  const f = fixture();
  f.emit('pointerdown', f.label);
  f.emit('pointermove', f.label, { clientY: 100 });
  f.emit('blur', f.outside); // Element focus changes are captured at window too.
  f.emit('pointerup', f.label, { clientY: 100 });
  f.click(f.label);
  f.flushTimers();
  assert.equal(f.result().actions, 0);
  assert.equal(f.result().nativeTaps, 0);
});

test('small finger motion is a tap and unrelated normal buttons are untouched', () => {
  const f = fixture();
  f.emit('pointerdown', f.label);
  f.emit('pointermove', f.label, { clientX: 34, clientY: 44 });
  f.emit('pointerup', f.label, { clientX: 34, clientY: 44 });
  f.click(f.label);
  assert.equal(f.result().actions, 1);
  const unrelated = f.emit('click', f.outside);
  assert.equal(unrelated.stopped, false);
  assert.equal(unrelated.defaultPrevented, false);
});

test('destroy removes every delegated listener and pending cleanup timer exactly once', () => {
  const f = fixture();
  f.emit('click', f.label);
  assert.equal(f.timers.size, 1);
  assert.ok([...f.listeners.values()].flat().length > 0);
  f.helper.destroy(); f.helper.destroy();
  assert.equal(f.helper.enabled, false);
  assert.equal(f.helper.markup('after-destroy'), '');
  assert.equal(f.timers.size, 0);
  assert.equal([...f.listeners.values()].flat().length, 0);
});
