import { elapsedPrecise } from './model.js?v=0.9.1';

// A started match remains active during stoppages and between periods. Merely
// configuring a fresh match must not keep an otherwise idle phone awake.
export function shouldKeepScreenAwake(game) {
  return Boolean(game && !game.finished && (
    game.start !== null && game.start !== undefined || elapsedPrecise(game) > 0 ||
    game.events?.length > 0 || Number(game.period) > 1
  ));
}

/** Optional Screen Wake Lock API; no media loops or match-data changes. */
export function createScreenWakeLock(environment = globalThis) {
  let document, api, supported = false;
  try { document = environment.document; api = environment.navigator?.wakeLock; supported = typeof api?.request === 'function'; }
  catch { /* Unsupported/restricted environments keep ordinary match controls. */ }
  let wanted = false, disposed = false, pageShown = true, generation = 0;
  let sentinel = null, releaseListener = null, pending = null;
  let retryTimer = null, retryCount = 0, status = supported ? 'idle' : 'unsupported';
  const listeners = [];
  const retryDelays = [500, 2000, 10000];

  const eligible = () => supported && !disposed && wanted && pageShown && document?.visibilityState === 'visible';

  function clearRetry() {
    if (retryTimer !== null) environment.clearTimeout?.(retryTimer);
    retryTimer = null;
  }

  function releaseSafely(lock) {
    try { Promise.resolve(lock?.release()).catch(() => {}); }
    catch { /* Releasing a system resource may never interrupt the game. */ }
  }

  function forgetSentinel() {
    const previous = sentinel;
    try { if (previous && releaseListener) previous.removeEventListener?.('release', releaseListener); }
    catch { /* The platform may already have disposed the sentinel. */ }
    sentinel = null; releaseListener = null;
    return previous;
  }

  function suspend() {
    generation++;
    clearRetry();
    releaseSafely(forgetSentinel());
    status = supported ? 'idle' : 'unsupported';
  }

  function scheduleRecovery() {
    // The OS may revoke locks for power policy. Recover from an isolated
    // release, but never spin indefinitely against a system refusal.
    if (!eligible() || retryTimer !== null || retryCount >= retryDelays.length ||
      typeof environment.setTimeout !== 'function') return;
    const delay = retryDelays[retryCount++];
    retryTimer = environment.setTimeout(() => {
      retryTimer = null;
      void sync();
    }, delay);
  }

  function sync() {
    if (!eligible()) { suspend(); return Promise.resolve(false); }
    if (sentinel && !sentinel.released) return Promise.resolve(true);
    if (sentinel?.released) forgetSentinel();
    if (pending) return pending.promise;
    clearRetry();
    const request = { generation, promise: null };
    pending = request;
    status = 'requesting';
    request.promise = (async () => {
      let next;
      try { next = await api.request('screen'); }
      catch { if (request.generation === generation) status = 'unavailable'; }
      finally { if (pending === request) pending = null; }
      if (!next) {
        // A refused request from the old hidden/finished generation must not
        // strand a currently active visible match. A current refusal is final
        // until a user interaction or lifecycle change; do not retry in a loop.
        if (request.generation !== generation && eligible()) void sync();
        return false;
      }
      if (request.generation !== generation || !eligible()) {
        releaseSafely(next);
        // A pause/hidden state may have ended while this older request waited.
        if (eligible()) void sync();
        return false;
      }
      if (next.released) { status = 'released'; scheduleRecovery(); return false; }
      sentinel = next;
      releaseListener = () => {
        if (sentinel !== next) return; // A late event cannot clear a newer lock.
        forgetSentinel();
        status = 'released';
        scheduleRecovery();
      };
      try { next.addEventListener('release', releaseListener, { once: true }); }
      catch { releaseSafely(forgetSentinel()); status = 'unavailable'; return false; }
      status = 'held';
      // Cover a platform release between request resolution and listener setup.
      if (next.released) releaseListener();
      return sentinel === next && !next.released;
    })();
    return request.promise;
  }

  function refresh() {
    retryCount = 0;
    clearRetry();
    return sync();
  }

  function setActive(active) {
    if (disposed) return Promise.resolve(false);
    const next = Boolean(active);
    if (wanted !== next) { wanted = next; generation++; retryCount = 0; }
    return sync();
  }

  function listen(target, type, listener) {
    if (typeof target?.addEventListener !== 'function') return;
    target.addEventListener(type, listener);
    listeners.push([target, type, listener]);
  }

  listen(document, 'visibilitychange', () => { void refresh(); });
  listen(environment, 'pagehide', () => { pageShown = false; suspend(); });
  listen(environment, 'pageshow', () => { pageShown = true; void refresh(); });
  listen(document, 'click', event => {
    // Some mobile engines need fresh user activation after a system refusal.
    if (event.isTrusted && eligible() && !sentinel && !pending) void refresh();
  });

  function dispose() {
    if (disposed) return;
    disposed = true; wanted = false;
    suspend();
    for (const [target, type, listener] of listeners) target.removeEventListener?.(type, listener);
  }

  return {
    setActive, refresh, dispose,
    getState: () => ({ supported, wanted, held: Boolean(sentinel && !sentinel.released), pending: Boolean(pending), status }),
  };
}
