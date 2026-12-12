// Optional native-switch feedback for a real tap. This is tap feedback, not a
// storage-success signal. The normal button remains the accessible control.
// Label-overlay technique informed by ios-haptics; see THIRD_PARTY_NOTICES.md.
let instanceNumber = 0;
const DRAG_DISTANCE = 10;

export function createTapHaptics(environment = globalThis) {
  let document, enabled = false;
  try {
    document = environment.document;
    const navigator = environment.navigator;
    const probe = document?.createElement('input');
    enabled = Boolean(probe && 'switch' in probe && Number(navigator?.maxTouchPoints) > 0 &&
      typeof navigator?.vibrate !== 'function' && typeof document.addEventListener === 'function');
  } catch { /* Unsupported environments keep the ordinary buttons. */ }

  const prefix = `tap-haptic-${++instanceNumber}-`;
  const keys = new Map(), ids = new Set(), pending = new Map(), gestures = new Map();
  const pointers = new Map();
  const listeners = [];
  let destroyed = false;
  const controller = { enabled, markup, destroy };

  function markup(key) {
    if (!controller.enabled || destroyed) return '';
    key = String(key);
    let id = keys.get(key);
    if (!id) { id = `${prefix}${keys.size + 1}`; keys.set(key, id); ids.add(id); }
    return `<label class="tap-haptic-label" data-tap-haptic="label" for="${id}" aria-hidden="true"></label><input class="tap-haptic-switch" data-tap-haptic="switch" id="${id}" type="checkbox" switch tabindex="-1" aria-hidden="true">`;
  }

  function targetFor(event) {
    const node = event.target?.closest?.('[data-tap-haptic]');
    if (!node) return null;
    const kind = node.getAttribute('data-tap-haptic');
    const id = kind === 'label' ? node.getAttribute('for') : node.id;
    if (!ids.has(id) || !['label', 'switch'].includes(kind)) return null;
    const button = node.closest('button[data-haptic-button]');
    return { node, kind, id, button };
  }

  function canActivate(target) {
    const { node, button, id } = target;
    const input = document.getElementById(id);
    return Boolean(node.isConnected && button?.isConnected && input?.isConnected &&
      node.closest('button[data-haptic-button]') === button &&
      input.closest('button[data-haptic-button]') === button && !button.disabled && !input.disabled &&
      button.getAttribute('aria-disabled') !== 'true');
  }

  function forgetPending(id) {
    const activation = pending.get(id);
    if (!activation) return;
    pending.delete(id);
    if (activation.timer !== undefined) environment.clearTimeout?.(activation.timer);
  }

  function activateButton(target, activation) {
    if (!canActivate(target) || activation.button !== target.button ||
      document.getElementById(target.id) !== activation.input || gestures.get(target.id)?.blocked) return;
    gestures.delete(target.id);
    // This forwards only the ordinary application action, never switch haptics.
    // Using the original button also preserves native form submission.
    target.button.click();
  }

  function handleClick(event) {
    const target = targetFor(event);
    if (!target) return; // Includes ordinary keyboard and forwarded button.click().
    // Neither the label tap nor its forwarded input click may reach the app's
    // delegated click handler: that would record the same save twice.
    event.stopPropagation();
    if (target.kind === 'label') {
      forgetPending(target.id);
      const gesture = gestures.get(target.id);
      if (!event.isTrusted || event.defaultPrevented || !canActivate(target) || gesture?.blocked) {
        event.preventDefault();
        return;
      }
      const activation = { button: target.button, input: document.getElementById(target.id), timer: undefined };
      pending.set(target.id, activation);
      // The label normally forwards synchronously. If a browser does not send
      // that switch click, optional feedback must not swallow a real button tap.
      activation.timer = environment.setTimeout?.(() => {
        if (pending.get(target.id) !== activation) return;
        forgetPending(target.id); // Consume first: a late switch click is inert.
        activateButton(target, activation);
      }, 0);
      // Do not preventDefault: the user's actual tap must activate the switch.
      return;
    }

    const activation = pending.get(target.id);
    if (!activation || !event.isTrusted || event.defaultPrevented) return;
    forgetPending(target.id); // Consume only usable native forwarding, before re-entry.
    // The trusted switch has already produced its native tap feedback. Only
    // forward the application action; never click the label or switch in JS.
    activateButton(target, activation);
  }

  function blockActiveGestures() {
    for (const gesture of gestures.values()) if (gesture.active) gesture.blocked = true;
  }

  function resetInteractions() {
    for (const id of pending.keys()) forgetPending(id);
    pointers.clear();
    gestures.clear();
  }

  function resetPreviousPrimary(pointerType) {
    // At most one pointer of each type can be primary. A new primary down
    // therefore starts a new sequence of that type, even if a native keyboard,
    // dialog or app switch swallowed the previous pointerup/pointercancel.
    // Without recovery, that old pointer would block every subsequent save as
    // a supposed two-finger gesture. Keep other pointer types and secondary
    // touches intact so actual multitouch still cannot record accidentally.
    for (const [pointerId, previous] of pointers) {
      if (previous.type !== pointerType) continue;
      if (previous.gesture) {
        forgetPending(previous.gesture.id);
        gestures.delete(previous.gesture.id);
      }
      pointers.delete(pointerId);
    }
  }

  function handlePointerDown(event) {
    if (!event.isTrusted) return;
    const pointerType = event.pointerType || 'touch';
    if (event.isPrimary === true) resetPreviousPrimary(pointerType);
    const target = targetFor(event);
    const gesture = target?.kind === 'label' ? {
      id: target.id, active: true, blocked: Boolean(event.button > 0 || event.isPrimary === false),
      x: Number(event.clientX) || 0, y: Number(event.clientY) || 0,
    } : null;
    pointers.set(event.pointerId, { type: pointerType, gesture });
    if (gesture) { forgetPending(gesture.id); gestures.set(gesture.id, gesture); }
    if (pointers.size > 1) blockActiveGestures();
  }

  function markMovement(event, gesture) {
    if (!gesture) return;
    if (Math.hypot((Number(event.clientX) || 0) - gesture.x,
      (Number(event.clientY) || 0) - gesture.y) > DRAG_DISTANCE) gesture.blocked = true;
  }

  function handlePointerMove(event) {
    if (event.isTrusted) markMovement(event, pointers.get(event.pointerId)?.gesture);
    // No preventDefault or pointer capture: a pan must remain a browser gesture.
  }

  function finishPointer(event) {
    if (!event.isTrusted) return;
    const gesture = pointers.get(event.pointerId)?.gesture;
    if (gesture) {
      markMovement(event, gesture);
      gesture.active = false;
      if (event.type === 'pointercancel') { gesture.blocked = true; forgetPending(gesture.id); }
    }
    pointers.delete(event.pointerId);
  }

  function handleTouchStart(event) {
    if (event.isTrusted && event.touches?.length > 1) blockActiveGestures();
  }

  function handleWindowBlur(event) {
    // Captured element blur events do not end a page interaction sequence.
    if (event.target === environment) resetInteractions();
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'hidden') resetInteractions();
  }

  function listen(type, handler, passive = false, target = document) {
    if (typeof target?.addEventListener !== 'function') return;
    const options = { capture: true, passive };
    target.addEventListener(type, handler, options);
    listeners.push([target, type, handler, options]);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    controller.enabled = false;
    for (const [target, type, handler, options] of listeners) target.removeEventListener(type, handler, options);
    resetInteractions();
    keys.clear(); ids.clear();
  }

  if (enabled) {
    listen('click', handleClick);
    listen('pointerdown', handlePointerDown, true);
    listen('pointermove', handlePointerMove, true);
    listen('pointerup', finishPointer, true);
    listen('pointercancel', finishPointer, true);
    listen('touchstart', handleTouchStart, true);
    listen('blur', handleWindowBlur, true, environment);
    listen('visibilitychange', handleVisibilityChange, true);
  }
  return controller;
}
