// Call only after the event has been persisted. Hardware feedback is optional:
// Safari/iOS uses separate direct-tap feedback in tap-haptics.js; this helper
// confirms persistence. Device settings may suppress optional vibration.
const activeVisuals = new WeakMap();

export function confirmEventSaved(event, environment = globalThis) {
  if (!event || !['Maali', 'Torjunta'].includes(event.type)) return;

  try {
    const device = environment.navigator;
    if (typeof device?.vibrate === 'function') {
      device.vibrate(event.type === 'Maali' ? [25, 50, 35] : 20);
    }
  } catch { /* Optional feedback must never interrupt a saved event. */ }

  try {
    if (environment.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const selector = event.type === 'Maali' ? '.scoreboard' :
      ['home', 'away'].includes(event.team) ? `.quick-save[data-team="${event.team}"]` : null;
    const target = selector && environment.document?.querySelector(selector);
    if (typeof target?.animate !== 'function') return;
    activeVisuals.get(target)?.cancel();
    // An inset highlight confirms the write without moving or resizing controls.
    const animation = target.animate([
      { boxShadow: 'inset 0 0 0 3px currentColor', offset: 0 },
      { boxShadow: 'inset 0 0 0 3px currentColor', offset: 0.22 },
      { boxShadow: 'inset 0 0 0 3px transparent', offset: 1 },
    ], { duration: event.type === 'Maali' ? 280 : 200, easing: 'ease-out' });
    activeVisuals.set(target, animation);
    const cleanup = () => {
      if (activeVisuals.get(target) === animation) activeVisuals.delete(target);
    };
    animation.onfinish = cleanup;
    animation.oncancel = cleanup;
  } catch { /* The existing accessible success message remains the fallback. */ }
}
