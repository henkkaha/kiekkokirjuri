import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../model.js';
import { createScreenWakeLock, shouldKeepScreenAwake } from '../screen-wake-lock.js';

const settle = async () => { await Promise.resolve(); await Promise.resolve(); };

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(handler);
    },
    removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
    fire(type, fields = {}) { for (const handler of [...(listeners.get(type) || [])]) handler({ type, target: this, ...fields }); },
    listenerCount: () => [...listeners.values()].reduce((sum, group) => sum + group.size, 0),
  };
}

function fixture({ supported = true } = {}) {
  const requests = [], timers = new Map(), document = eventTarget();
  let timerId = 0;
  document.visibilityState = 'visible';
  const environment = {
    ...eventTarget(), document,
    navigator: supported ? { wakeLock: { request(type) {
      assert.equal(this, environment.navigator.wakeLock);
      assert.equal(type, 'screen');
      let resolve, reject;
      const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
      requests.push({ resolve, reject, promise });
      return promise;
    } } } : {},
    setTimeout(callback, delay) { const id = ++timerId; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
  };
  const controller = createScreenWakeLock(environment);
  function grant(index = requests.length - 1, { released = false, releaseError = null } = {}) {
    const lock = {
      ...eventTarget(), released, releases: 0,
      release() {
        this.releases++;
        if (releaseError === 'throw') throw new Error('Already disposed');
        if (releaseError === 'reject') return Promise.reject(new Error('Platform release failed'));
        this.released = true; this.fire('release');
        return Promise.resolve();
      },
      autoRelease() { this.released = true; this.fire('release'); },
    };
    requests[index].resolve(lock);
    return lock;
  }
  function runTimer() {
    const [id, value] = timers.entries().next().value || [];
    if (id === undefined) return false;
    timers.delete(id); value.callback(); return true;
  }
  return { environment, document, controller, requests, timers, grant, runTimer };
}

test('awake intent covers a whole started unfinished match, including pauses and intermissions', () => {
  const fresh = createGame();
  assert.equal(shouldKeepScreenAwake(fresh), false);
  assert.equal(shouldKeepScreenAwake({ ...fresh, configured: true }), false);
  for (const started of [
    { ...fresh, start: Date.now() },
    { ...fresh, seconds: 1.5, start: null },
    { ...fresh, period: 2, seconds: 0, start: null },
    { ...fresh, events: [{ type: 'Torjunta' }] },
  ]) {
    assert.equal(shouldKeepScreenAwake(started), true);
    assert.equal(shouldKeepScreenAwake(JSON.parse(JSON.stringify(started))), true, 'restored active games retain intent');
    assert.equal(shouldKeepScreenAwake({ ...started, finished: true }), false);
  }
  assert.equal(shouldKeepScreenAwake(null), false);
});

test('restored active match acquires once, survives ordinary renders and stoppages, then releases for a new match', async () => {
  const h = fixture();
  const game = { ...createGame(), seconds: 40, start: Date.now() };
  const first = h.controller.setActive(shouldKeepScreenAwake(game));
  const repeated = h.controller.setActive(shouldKeepScreenAwake(game));
  assert.equal(h.requests.length, 1, 'deduplicate pending acquisition');
  const lock = h.grant();
  assert.equal(await first, true); assert.equal(await repeated, true);
  await h.controller.setActive(shouldKeepScreenAwake({ ...game, start: null }));
  assert.equal(h.requests.length, 1); assert.equal(lock.releases, 0);
  await h.controller.setActive(shouldKeepScreenAwake({ ...game, period: 2, seconds: 0, start: null }));
  assert.equal(lock.releases, 0, 'intermission is part of the match');
  await h.controller.setActive(shouldKeepScreenAwake(createGame()));
  assert.equal(lock.releases, 1); assert.equal(h.controller.getState().held, false);
});

test('an automatic release clears its sentinel and reacquires with bounded recovery', async () => {
  const h = fixture();
  let ready = h.controller.setActive(true), lock = h.grant(); await ready;
  for (let attempt = 0; attempt < 3; attempt++) {
    lock.autoRelease();
    assert.equal(h.controller.getState().held, false);
    assert.equal(h.timers.size, 1);
    h.runTimer(); lock = h.grant(); await settle();
    assert.equal(h.controller.getState().held, true);
  }
  lock.autoRelease();
  assert.equal(h.timers.size, 0, 'do not loop indefinitely against power policy');
  assert.equal(h.requests.length, 4);
  h.document.fire('click', { isTrusted: true });
  assert.equal(h.requests.length, 5, 'a real tap permits a fresh retry');
  h.grant(); await settle();
  assert.equal(h.controller.getState().held, true);
});

test('hidden pages release immediately and only a still-active visible match reacquires', async () => {
  const h = fixture();
  const ready = h.controller.setActive(true), first = h.grant(); await ready;
  h.document.visibilityState = 'hidden'; h.document.fire('visibilitychange');
  assert.equal(first.releases, 1); assert.equal(h.controller.getState().held, false);
  assert.equal(h.requests.length, 1);
  h.document.visibilityState = 'visible'; h.document.fire('visibilitychange');
  const second = h.grant(); await settle();
  assert.equal(h.controller.getState().held, true);
  first.fire('release');
  assert.equal(h.controller.getState().held, true, 'late old sentinel event cannot clear the new lock');
  await h.controller.setActive(false);
  assert.equal(second.releases, 1);
  h.document.visibilityState = 'hidden'; h.document.fire('visibilitychange');
  h.document.visibilityState = 'visible'; h.document.fire('visibilitychange');
  assert.equal(h.requests.length, 2, 'finished match stays released');
});

test('late grants after finish, hidden-page transition, pagehide or disposal are released instead of retained', async () => {
  for (const mode of ['finish', 'hidden', 'pagehide', 'dispose']) {
    const h = fixture();
    const ready = h.controller.setActive(true);
    if (mode === 'finish') await h.controller.setActive(false);
    if (mode === 'hidden') { h.document.visibilityState = 'hidden'; h.document.fire('visibilitychange'); }
    if (mode === 'pagehide') h.environment.fire('pagehide');
    if (mode === 'dispose') h.controller.dispose();
    const late = h.grant();
    assert.equal(await ready, false, mode);
    assert.equal(late.releases, 1, mode);
    assert.equal(h.controller.getState().held, false, mode);
    assert.equal(h.requests.length, 1, mode);
  }
});

test('hide-and-return while a request is pending replaces a late grant or rejection without overlapping requests', async () => {
  for (const resolution of ['grant', 'reject']) {
    const h = fixture();
    const oldRequest = h.controller.setActive(true);
    h.document.visibilityState = 'hidden'; h.document.fire('visibilitychange');
    h.document.visibilityState = 'visible'; h.document.fire('visibilitychange');
    assert.equal(h.requests.length, 1, 'wait for the old request to settle');
    const oldLock = resolution === 'grant' ? h.grant(0) : null;
    if (resolution === 'reject') h.requests[0].reject(new Error('Old hidden document request denied'));
    assert.equal(await oldRequest, false);
    assert.equal(h.requests.length, 2, `${resolution}: fresh visible generation is requested`);
    if (oldLock) assert.equal(oldLock.releases, 1);
    h.grant(1); await settle();
    assert.equal(h.controller.getState().held, true);
  }
});

test('a current denial, unsupported API, or synchronous API error never blocks the match or creates a retry loop', async () => {
  const unsupported = fixture({ supported: false });
  assert.equal(await unsupported.controller.setActive(true), false);
  assert.equal(unsupported.requests.length, 0);
  assert.equal(unsupported.controller.getState().status, 'unsupported');
  for (const throwsSynchronously of [false, true]) {
    const h = fixture();
    if (throwsSynchronously) h.environment.navigator.wakeLock.request = () => { throw new Error('Denied'); };
    const request = h.controller.setActive(true);
    if (!throwsSynchronously) h.requests[0].reject(new Error('Denied'));
    assert.equal(await request, false);
    assert.equal(h.timers.size, 0);
    assert.equal(h.controller.getState().status, 'unavailable');
    h.document.fire('click', { isTrusted: false });
    assert.equal(h.requests.length, throwsSynchronously ? 0 : 1, 'synthetic clicks do not retry permissions');
  }
  const restricted = createScreenWakeLock({ get navigator() { throw new Error('Restricted'); } });
  assert.equal(await restricted.setActive(true), false);
});

test('already released grants and thrown/rejected releases are handled without an unhandled promise or endless acquisition', async () => {
  const expired = fixture();
  const initial = expired.controller.setActive(true); expired.grant(0, { released: true });
  assert.equal(await initial, false); assert.equal(expired.timers.size, 1);
  await expired.controller.setActive(false);
  assert.equal(expired.timers.size, 0);
  for (const releaseError of ['throw', 'reject']) {
    const h = fixture();
    const ready = h.controller.setActive(true); h.grant(0, { releaseError }); await ready;
    assert.equal(await h.controller.setActive(false), false);
    await settle();
    assert.equal(h.controller.getState().held, false);
  }
});

test('pagehide/pageshow cover bfcache and dispose removes every listener and pending recovery', async () => {
  const h = fixture();
  const ready = h.controller.setActive(true), first = h.grant(); await ready;
  h.environment.fire('pagehide'); assert.equal(first.releases, 1);
  h.environment.fire('pageshow');
  const second = h.grant(); await settle();
  second.autoRelease(); assert.equal(h.timers.size, 1);
  h.controller.dispose(); h.controller.dispose();
  assert.equal(h.timers.size, 0);
  assert.equal(h.document.listenerCount(), 0);
  assert.equal(h.environment.listenerCount(), 0);
  assert.equal(await h.controller.setActive(true), false);
  assert.equal(h.requests.length, 2);
});
