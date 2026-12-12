import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { File } from 'node:buffer';
import vm from 'node:vm';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

// Run the actual DOM-bound action handlers with a minimal, observable UI.
function functionSource(name) {
  const start = app.search(new RegExp(`^(?:async )?function ${name}\\(`, 'm'));
  assert.ok(start >= 0, `Missing application handler: ${name}`);
  const rest = app.slice(start);
  const next = rest.slice(1).search(/\n(?:async )?function [\w]+\(/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function node() {
  const attributes = new Map(), classes = new Set();
  return {
    textContent: '', innerHTML: '', hidden: false, disabled: false, isConnected: true,
    dataset: {}, value: '', selected: false, focused: false,
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    removeAttribute(name) { attributes.delete(name); },
    classList: {
      add(...names) { for (const name of names) classes.add(name); },
      remove(...names) { for (const name of names) classes.delete(name); },
      contains(name) { return classes.has(name); },
      toggle(name, force) { const add = force ?? !classes.has(name); if (add) classes.add(name); else classes.delete(name); return add; },
    },
    select() { this.selected = true; },
    setSelectionRange(start, end) { this.selection = [start, end]; },
    focus() { this.focused = true; },
    scrollIntoView() {},
  };
}

function harness({ clipboard, save, nativeShare, language = 'sv' } = {}) {
  const fields = Object.fromEntries(['sheet', 'copy-match-link', 'match-link-status', 'match-link', 'save-poster', 'share-poster'].map(id => [id, node()]));
  fields.sheet.open = true;
  fields['match-link'].hidden = true;
  const copies = [], previews = [], saves = [], shares = [], downloads = [];
  const originalGame = { id: 'snapshot-1', home: 'EKS White', away: 'HJK', events: [{ type: 'Maali', team: 'home', n: '15' }] };
  const originalBlob = new Blob(['prepared PNG'], { type: 'image/png' });
  const context = {
    sheetToken: 7, sharedMatchURL: 'https://example.test/kooste.html#match-one',
    posterBlob: originalBlob, posterURL: 'blob:prepared-preview',
    reportGame: originalGame, reportLanguage: language,
    $: id => fields[id],
    tr: (source, values = {}) => source.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? `{${key}}`),
    getLanguage: () => 'fi',
    displayTeam: (game, side) => game[side],
    score: () => ({ home: 1, away: 0 }), File,
    icon: name => `<svg data-icon="${name}"></svg>`,
    escapeHTML: value => String(value),
    navigator: {
      clipboard: { writeText(value) { copies.push(value); return clipboard ? clipboard(value) : Promise.resolve(); } },
      canShare: () => true,
      share(data) { shares.push(data); return nativeShare ? nativeShare(data) : Promise.resolve(); },
    },
    openImagePreview(blob, options) { previews.push({ blob, options }); return { close() {} }; },
    saveOrPreviewImage(blob, options) { saves.push({ blob, options }); return save ? save(blob, options) : Promise.resolve('shared'); },
    download(...args) { downloads.push(args); },
    notify() { assert.fail('Copy/image feedback must not rely on a toast hidden behind the modal'); },
    formError() { assert.fail('Expected feedback in the action’s inline status'); },
  };
  vm.createContext(context);
  vm.runInContext(['safeFilename', 'copyMatchLink', 'posterExportOptions', 'openPosterImage', 'savePoster', 'sharePoster'].map(functionSource).join('\n'), context);
  return { context, fields, copies, previews, saves, shares, downloads, originalGame, originalBlob };
}

const text = element => `${element.textContent} ${element.innerHTML}`;

test('copying a link shows pending state and announces success inside the dialog only after the clipboard accepts it', async () => {
  const pending = deferred();
  const h = harness({ clipboard: () => pending.promise });
  const action = h.context.copyMatchLink();
  assert.deepEqual(h.copies, ['https://example.test/kooste.html#match-one']);
  assert.equal(h.fields['copy-match-link'].disabled, true);
  await h.context.copyMatchLink();
  assert.equal(h.copies.length, 1, 'a repeated tap cannot start another pending clipboard write');
  assert.match(text(h.fields['copy-match-link']), /Kopioidaan/);
  assert.doesNotMatch(text(h.fields['match-link-status']), /kopioitu leikepöydälle/i);
  pending.resolve();
  await action;
  assert.equal(h.fields['copy-match-link'].disabled, false);
  assert.match(text(h.fields['copy-match-link']), /Kopioitu/);
  assert.match(text(h.fields['match-link-status']), /Linkki kopioitu leikepöydälle/);
  assert.equal(h.fields['match-link'].hidden, true);
});

test('a clipboard rejection offers manual copying and never displays a success confirmation', async () => {
  const h = harness({ clipboard: () => Promise.reject(new Error('clipboard blocked')) });
  await h.context.copyMatchLink();
  assert.equal(h.fields['copy-match-link'].disabled, false);
  assert.equal(h.fields['match-link'].hidden, false);
  assert.equal(h.fields['match-link'].selected, true);
  assert.match(text(h.fields['match-link-status']), /kopioi.*käsin/i);
  assert.doesNotMatch(text(h.fields['match-link-status']), /kopioitu leikepöydälle/i);
  assert.doesNotMatch(text(h.fields['copy-match-link']), /Kopioitu/);
});

test('a missing clipboard API follows the same manual-copy fallback', async () => {
  const h = harness();
  h.context.navigator = {};
  await h.context.copyMatchLink();
  assert.equal(h.fields['match-link'].hidden, false);
  assert.equal(h.fields['match-link'].selected, true);
  assert.match(text(h.fields['match-link-status']), /kopioi.*käsin/i);
});

test('late clipboard success or rejection cannot alter a closed or replacement share dialog', async () => {
  for (const outcome of ['success', 'failure']) {
    for (const replacement of ['closed', 'replaced', 'new-link']) {
      const pending = deferred();
      const h = harness({ clipboard: () => pending.promise });
      const action = h.context.copyMatchLink();
      if (replacement === 'closed') h.fields.sheet.open = false;
      if (replacement === 'replaced') h.context.sheetToken++;
      if (replacement === 'new-link') h.context.sharedMatchURL = 'https://example.test/kooste.html#match-two';
      h.fields['copy-match-link'].innerHTML = 'Current dialog button';
      h.fields['match-link-status'].textContent = 'Current dialog message';
      if (outcome === 'success') pending.resolve(); else pending.reject(new Error('late rejection'));
      await action;
      assert.equal(h.fields['copy-match-link'].innerHTML, 'Current dialog button', `${outcome}/${replacement}`);
      assert.equal(h.fields['match-link-status'].textContent, 'Current dialog message', `${outcome}/${replacement}`);
      assert.equal(h.fields['match-link'].hidden, true, `${outcome}/${replacement}`);
      assert.equal(h.fields['match-link'].selected, false, `${outcome}/${replacement}`);
    }
  }
});

test('saving uses the already prepared image immediately and preserves the report snapshot and chosen image language', async () => {
  const pending = deferred();
  const h = harness({ save: () => pending.promise, language: 'sv' });
  const before = structuredClone(h.originalGame);
  const action = h.context.savePoster();
  assert.equal(h.saves.length, 1, 'native sharing helper must be called before any asynchronous boundary');
  assert.equal(h.saves[0].blob, h.originalBlob);
  assert.match(h.saves[0].options.filename, /^eks-white-hjk-.*sv\.png$/);
  assert.equal(h.saves[0].options.language, 'fi', 'save controls follow the app language, not the image language');
  assert.equal(h.saves[0].options.isCurrent(), true);
  assert.equal(h.fields['save-poster'].disabled, true);
  assert.equal(h.fields['share-poster'].disabled, true);
  await h.context.savePoster();
  await h.context.sharePoster();
  assert.equal(h.saves.length, 1);
  assert.equal(h.shares.length, 0, 'the second share action cannot compete with the save dialog');
  assert.deepEqual(h.originalGame, before);
  assert.deepEqual(h.downloads, [], 'no automatic PNG download');
  pending.resolve('shared');
  await action;
  assert.deepEqual(h.originalGame, before);
  assert.equal(h.context.reportLanguage, 'sv');
  assert.equal(h.fields['save-poster'].disabled, false);
  assert.equal(h.fields['share-poster'].disabled, false);
  assert.deepEqual(h.downloads, []);
});

test('the image-saving helper becomes stale when the source sheet or prepared snapshot changes', async () => {
  for (const replacement of ['closed', 'sheet', 'blob', 'game']) {
    const pending = deferred();
    const h = harness({ save: () => pending.promise });
    const action = h.context.savePoster();
    const options = h.saves[0].options;
    if (replacement === 'closed') h.fields.sheet.open = false;
    if (replacement === 'sheet') h.context.sheetToken++;
    if (replacement === 'blob') h.context.posterBlob = new Blob(['different']);
    if (replacement === 'game') h.context.reportGame = { ...h.originalGame, id: 'snapshot-2' };
    assert.equal(options.isCurrent(), false, replacement);
    pending.resolve('canceled');
    await action;
    assert.deepEqual(h.downloads, [], replacement);
  }
});

test('opening the preview uses the existing PNG without changing the report or triggering a download', () => {
  const h = harness({ language: 'en' });
  const before = structuredClone(h.originalGame);
  h.context.openPosterImage();
  assert.equal(h.previews.length, 1);
  assert.equal(h.previews[0].blob, h.originalBlob);
  assert.match(h.previews[0].options.filename, /en\.png$/);
  assert.deepEqual(h.originalGame, before);
  assert.equal(h.context.reportLanguage, 'en');
  assert.deepEqual(h.downloads, []);
});

test('no image-saving or preview action runs without a prepared image and report', async () => {
  for (const missing of ['posterBlob', 'reportGame']) {
    const h = harness();
    h.context[missing] = null;
    await h.context.savePoster();
    h.context.openPosterImage();
    assert.deepEqual(h.saves, []);
    assert.deepEqual(h.previews, []);
    assert.deepEqual(h.downloads, []);
  }
});

test('sharing an image and link hands off the prepared PNG immediately and guards against overlapping actions', async () => {
  const pending = deferred();
  const h = harness({ nativeShare: () => pending.promise });
  const action = h.context.sharePoster();
  assert.equal(h.shares.length, 1, 'no asynchronous image generation precedes the native share call');
  const data = h.shares[0];
  assert.equal(data.files.length, 1);
  assert.equal(data.files[0].type, 'image/png');
  assert.match(data.files[0].name, /sv\.png$/);
  assert.equal(data.url, h.context.sharedMatchURL);
  assert.match(data.text, /EKS White 1–0 HJK/);
  assert.equal(h.fields['share-poster'].disabled, true);
  assert.equal(h.fields['save-poster'].disabled, true);
  await h.context.sharePoster();
  await h.context.savePoster();
  assert.equal(h.shares.length, 1);
  assert.equal(h.saves.length, 0);
  pending.resolve();
  await action;
  assert.equal(h.fields['share-poster'].disabled, false);
  assert.equal(h.fields['save-poster'].disabled, false);
  assert.deepEqual(h.downloads, []);
});

test('unsupported or failed native sharing opens an image preview instead of silently downloading a file', async () => {
  for (const mode of ['unsupported', 'blocked']) {
    const h = harness({ nativeShare: () => Promise.reject(Object.assign(new Error('blocked'), { name: 'NotAllowedError' })) });
    if (mode === 'unsupported') h.context.navigator.canShare = () => false;
    await h.context.sharePoster();
    assert.equal(h.previews.length, 1, mode);
    assert.equal(h.previews[0].blob, h.originalBlob, mode);
    assert.deepEqual(h.downloads, [], mode);
    assert.equal(h.fields['share-poster'].disabled, false, mode);
  }
});

test('canceling the native share sheet leaves the current image intact without opening another UI or downloading', async () => {
  const h = harness({ nativeShare: () => Promise.reject(Object.assign(new Error('user canceled'), { name: 'AbortError' })) });
  await h.context.sharePoster();
  assert.deepEqual(h.previews, []);
  assert.deepEqual(h.downloads, []);
  assert.equal(h.context.posterBlob, h.originalBlob);
  assert.equal(h.context.reportGame, h.originalGame);
  assert.equal(h.fields['share-poster'].disabled, false);
});

test('a late native-share failure cannot open a preview over a replacement dialog', async () => {
  const pending = deferred();
  const h = harness({ nativeShare: () => pending.promise });
  const action = h.context.sharePoster();
  h.context.sheetToken++;
  pending.reject(Object.assign(new Error('late native failure'), { name: 'DataError' }));
  await action;
  assert.deepEqual(h.previews, []);
  assert.deepEqual(h.downloads, []);
});
