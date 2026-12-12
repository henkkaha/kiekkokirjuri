import test from 'node:test';
import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { IMAGE_EXPORT_MESSAGES, openImagePreview, saveOrPreviewImage } from '../image-export.js';

const png = new Blob(['test PNG bytes'], { type: 'image/png' });

function fixture({ canShare = true, share = () => Promise.resolve() } = {}) {
  const calls = [], revoked = [], timers = [], nativeShares = [];
  const document = { activeElement: null };
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.attributes = {}; this.listeners = new Map(); this.textContent = ''; this.className = ''; this.open = false; }
    get isConnected() { return this === document.body || Boolean(this.parent?.isConnected); }
    append(...children) { for (const child of children) { this.children.push(child); child.parent = this; } }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(name, callback) { this.listeners.set(name, [...this.listeners.get(name) || [], callback]); }
    dispatch(name) { return Promise.all((this.listeners.get(name) || []).map(callback => callback({ type: name }))); }
    showModal() { this.open = true; find(this, node => node.autofocus)?.focus(); }
    close() { this.open = false; this.dispatch('close'); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
    focus(options) { document.activeElement = this; this.lastFocusOptions = options; }
  }
  const find = (element, predicate) => predicate(element) ? element : element.children.map(child => find(child, predicate)).find(Boolean);
  document.createElement = tag => new Element(tag);
  document.body = new Element('body');
  const sourceButton = document.createElement('button');
  document.body.append(sourceButton);
  sourceButton.focus();
  let urlNumber = 0;
  const environment = {
    document,
    File: class extends File {
      constructor(...args) { calls.push('file'); super(...args); }
    },
    navigator: {
      canShare(data) {
        calls.push('canShare');
        assert.deepEqual(Object.keys(data), ['files']);
        assert.equal(data.files[0].type, 'image/png');
        if (typeof canShare === 'function') return canShare(data);
        return canShare;
      },
      share(data) {
        calls.push('share');
        assert.deepEqual(Object.keys(data), ['files'], 'image save must not attach links, titles or text');
        assert.equal(data.files.length, 1);
        nativeShares.push(data);
        return share(data);
      },
    },
    URL: {
      createObjectURL(blob) { assert.equal(blob, png); return `blob:test-image-${++urlNumber}`; },
      revokeObjectURL(url) { revoked.push(url); },
    },
    setTimeout(callback, delay) { timers.push({ callback, delay }); return timers.length; },
  };
  return {
    environment, document, calls, revoked, timers, nativeShares, sourceButton,
    find: className => find(document.body, node => node.className.split(' ').includes(className)),
    findAll: className => {
      const results = [];
      const walk = node => { if (node.className.split(' ').includes(className)) results.push(node); node.children.forEach(walk); };
      walk(document.body); return results;
    },
  };
}

test('native image saving begins in the initiating stack with one prepared PNG and no link metadata', async () => {
  let finish;
  const f = fixture({ share: () => new Promise(resolve => { finish = resolve; }) });
  const outcome = saveOrPreviewImage(png, { filename: 'EKS White–HJK.png', alt: 'Match', language: 'en' }, f.environment);
  assert.deepEqual(f.calls, ['file', 'canShare', 'share'], 'no asynchronous preparation may consume user activation');
  assert.equal(f.nativeShares[0].files[0].name, 'EKS White–HJK.png');
  assert.equal(f.find('image-export-dialog'), undefined);
  finish();
  assert.equal(await outcome, 'shared');
  assert.equal(f.find('image-export-dialog'), undefined, 'share completion does not show a saved-success claim or preview');
});

test('unsupported capabilities and non-cancel share errors open a visible image without auto-downloading', async () => {
  for (const mode of ['no-api', 'no-file', 'no-canShare', 'declined', 'canShare-throws', 'share-throws', 'share-rejects']) {
    const f = fixture({
      canShare: mode === 'canShare-throws' ? () => { throw new Error('blocked'); } : mode !== 'declined',
      share: () => { if (mode === 'share-throws') throw new Error('blocked'); return Promise.reject(new Error('blocked')); },
    });
    if (mode === 'no-api') delete f.environment.navigator.share;
    if (mode === 'no-file') delete f.environment.File;
    if (mode === 'no-canShare') delete f.environment.navigator.canShare;
    assert.equal(await saveOrPreviewImage(png, { filename: 'ottelu.png', alt: '<Ottelu & kuva>', language: 'sv' }, f.environment), 'preview', mode);
    const dialog = f.find('image-export-dialog'), image = f.find('image-export-image');
    assert.equal(dialog.open, true, mode);
    assert.equal(dialog.lang, 'sv');
    assert.equal(image.tagName, 'img');
    assert.equal(image.src, 'blob:test-image-1');
    assert.equal(image.alt, '<Ottelu & kuva>', 'provided text is assigned as a property, not parsed as HTML');
    assert.equal(f.find('image-export-download').download, 'ottelu.png');
    assert.equal(f.find('image-export-status').textContent, '', 'opening a preview does not start or claim a download');
    assert.deepEqual(f.revoked, []);
    dialog.close();
  }
});

test('canceling a native save leaves the source UI alone and stale fallback requests never reopen a closed export', async () => {
  const abort = Object.assign(new Error('canceled'), { name: 'AbortError' });
  const canceled = fixture({ share: () => Promise.reject(abort) });
  assert.equal(await saveOrPreviewImage(png, {}, canceled.environment), 'canceled');
  assert.equal(canceled.find('image-export-dialog'), undefined);
  assert.equal(canceled.document.activeElement, canceled.sourceButton);

  let reject, current = true;
  const stale = fixture({ share: () => new Promise((resolve, rejectShare) => { reject = rejectShare; }) });
  const outcome = saveOrPreviewImage(png, { isCurrent: () => current }, stale.environment);
  current = false;
  reject(new Error('share failed after source was closed'));
  assert.equal(await outcome, 'canceled');
  assert.equal(stale.find('image-export-dialog'), undefined);
  const initial = fixture();
  assert.equal(await saveOrPreviewImage(png, { isCurrent: () => false }, initial.environment), 'canceled');
  assert.deepEqual(initial.calls, []);
});

test('preview has translated accessible controls, closes cleanly, and restores the original focus', () => {
  for (const [language, heading, close, download] of [
    ['fi', 'Tallenna kuva', 'Sulje kuva', 'Lataa kuvatiedosto'],
    ['en', 'Save image', 'Close image', 'Download image file'],
    ['sv', 'Spara bild', 'Stäng bilden', 'Ladda ner bildfil'],
  ]) {
    const f = fixture({ canShare: false });
    const preview = openImagePreview(png, { language }, f.environment);
    assert.equal(f.find('image-export-title').textContent, heading);
    assert.equal(f.find('image-export-close').attributes['aria-label'], close);
    assert.equal(f.find('image-export-download').textContent, download);
    assert.equal(preview.dialog.attributes['aria-labelledby'], f.find('image-export-title').id);
    assert.equal(preview.dialog.attributes['aria-describedby'], f.find('image-export-hint').id);
    assert.equal(f.find('image-export-status').attributes.role, 'status');
    assert.equal(f.find('image-export-status').attributes['aria-live'], 'polite');
    preview.close();
    preview.close();
    assert.deepEqual(f.revoked, ['blob:test-image-1'], 'each object URL is released exactly once');
    assert.equal(f.document.activeElement, f.sourceButton);
    assert.deepEqual(f.sourceButton.lastFocusOptions, { preventScroll: true });
    assert.equal(f.find('image-export-dialog'), undefined);
  }
  for (const translations of Object.values(IMAGE_EXPORT_MESSAGES)) {
    assert.ok(translations.en.length && translations.sv.length);
  }
});

test('explicit download announces its start while browser save options preserve the image URL without false success', async () => {
  for (const action of ['download', 'contextmenu']) {
    const f = fixture({ canShare: false });
    const preview = openImagePreview(png, { language: 'en' }, f.environment);
    if (action === 'download') {
      await f.find('image-export-download').dispatch('click');
      assert.match(f.find('image-export-status').textContent, /Download started/);
    } else {
      await f.find('image-export-image').dispatch('contextmenu');
      assert.equal(f.find('image-export-status').textContent, '');
    }
    assert.doesNotMatch(f.find('image-export-status').textContent, /saved/i);
    preview.close();
    assert.deepEqual(f.revoked, []);
    assert.equal(f.timers.length, 1);
    assert.equal(f.timers[0].delay, 60000);
    f.timers[0].callback();
    assert.deepEqual(f.revoked, ['blob:test-image-1']);
  }
});

test('preview native saving reuses the prepared file and preserves its URL until an active handoff finishes', async () => {
  let finish;
  const f = fixture({ share: () => new Promise(resolve => { finish = resolve; }) });
  const preview = openImagePreview(png, { filename: 'match.png' }, f.environment);
  assert.deepEqual(f.calls, ['file', 'canShare']);
  const pending = f.find('image-export-primary').dispatch('click');
  assert.deepEqual(f.calls, ['file', 'canShare', 'share'], 'a trusted preview click must not prepare asynchronously');
  assert.equal(f.find('image-export-primary').disabled, true);
  preview.close();
  assert.deepEqual(f.revoked, [], 'do not release while the native handoff remains open');
  finish();
  await pending;
  assert.deepEqual(f.revoked, ['blob:test-image-1']);
  assert.equal(f.find('image-export-dialog'), undefined);
});

test('native preview cancellation is quiet while genuine errors remain visible in the preview', async () => {
  for (const cancel of [true, false]) {
    const error = Object.assign(new Error('failed'), { name: cancel ? 'AbortError' : 'NotAllowedError' });
    const f = fixture({ share: () => Promise.reject(error) });
    const preview = openImagePreview(png, { language: 'en' }, f.environment);
    await f.find('image-export-primary').dispatch('click');
    assert.equal(f.find('image-export-primary').disabled, false);
    assert.equal(preview.dialog.open, true);
    if (cancel) assert.equal(f.find('image-export-status').textContent, '');
    else assert.match(f.find('image-export-status').textContent, /Could not open sharing options/);
    assert.deepEqual(f.revoked, []);
    preview.close();
  }
});

test('replacing a preview releases the old image, and closing never focuses a detached source control', () => {
  const f = fixture({ canShare: false });
  const first = openImagePreview(png, {}, f.environment);
  const second = openImagePreview(png, {}, f.environment);
  assert.equal(first.dialog.isConnected, false);
  assert.equal(second.dialog.isConnected, true);
  assert.equal(f.findAll('image-export-dialog').length, 1);
  assert.deepEqual(f.revoked, ['blob:test-image-1']);
  f.sourceButton.remove();
  second.close();
  assert.notEqual(f.document.activeElement, f.sourceButton);
  assert.deepEqual(f.revoked, ['blob:test-image-1', 'blob:test-image-2']);
});
