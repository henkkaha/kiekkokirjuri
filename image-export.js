import { createTranslator } from './i18n.js?v=0.8.6';

export const IMAGE_EXPORT_MESSAGES = {
  'Tallenna kuva': { en: 'Save image', sv: 'Spara bild' },
  'Sulje kuva': { en: 'Close image', sv: 'Stäng bilden' },
  'Ottelukuva': { en: 'Match image', sv: 'Matchbild' },
  'Tallenna tai jaa': { en: 'Save or share', sv: 'Spara eller dela' },
  'Lataa kuvatiedosto': { en: 'Download image file', sv: 'Ladda ner bildfil' },
  'Puhelimessa voit painaa kuvaa pitkään ja valita tallennuksen. Tietokoneella voit ladata kuvatiedoston.': {
    en: 'On your phone, press and hold the image to see saving options. On a computer, download the image file.',
    sv: 'På telefonen kan du hålla bilden nedtryckt för att se sparalternativ. På en dator kan du ladda ner bildfilen.',
  },
  'Lataus käynnistettiin. Tarkista selaimen lataukset.': {
    en: 'Download started. Check your browser’s downloads.',
    sv: 'Nedladdningen startades. Kontrollera webbläsarens nedladdningar.',
  },
  'Jakovalikkoa ei voitu avata. Voit painaa kuvaa pitkään tai ladata kuvatiedoston.': {
    en: 'Could not open sharing options. You can press and hold the image or download the image file.',
    sv: 'Det gick inte att öppna delningsalternativen. Du kan hålla bilden nedtryckt eller ladda ner bildfilen.',
  },
};

const translate = createTranslator(IMAGE_EXPORT_MESSAGES);
const openPreviews = new WeakMap();
let previewNumber = 0;

function prepareFileShare(blob, filename, environment) {
  try {
    const navigator = environment.navigator;
    if (typeof environment.File !== 'function' || typeof navigator?.share !== 'function' ||
      typeof navigator.canShare !== 'function') return null;
    const file = new environment.File([blob], filename, { type: 'image/png' });
    return navigator.canShare({ files: [file] }) ? { navigator, file } : null;
  } catch { return null; }
}

/** Keep the native share call in the initiating click's activation. A completed
 * share promise does not tell us whether the image was saved to Photos. */
export async function saveOrPreviewImage(blob, options = {}, environment = globalThis) {
  if (options.isCurrent && !options.isCurrent()) return 'canceled';
  const filename = options.filename || 'ottelukooste.png';
  const prepared = prepareFileShare(blob, filename, environment);
  if (prepared) {
    try {
      await prepared.navigator.share({ files: [prepared.file] });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'canceled';
    }
  }
  // The source dialog may have been closed while the native share was pending.
  if (options.isCurrent && !options.isCurrent()) return 'canceled';
  openImagePreview(blob, { ...options, filename }, environment);
  return 'preview';
}

/** A real image element preserves the browser's image context menu, including
 * iPhone long-press options. No automatic download or popup is needed. */
export function openImagePreview(blob, { filename = 'ottelukooste.png', alt, language = 'fi' } = {}, environment = globalThis) {
  const document = environment.document;
  openPreviews.get(document)?.close();
  const previousFocus = document.activeElement;
  const tr = source => translate(source, {}, language);
  const prepared = prepareFileShare(blob, filename, environment);
  const url = environment.URL.createObjectURL(blob);
  const id = `image-export-${++previewNumber}`;
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const dialog = element('dialog', 'image-export-dialog');
  dialog.lang = ['fi', 'en', 'sv'].includes(language) ? language : 'fi';
  dialog.setAttribute('aria-labelledby', `${id}-title`);
  dialog.setAttribute('aria-describedby', `${id}-hint`);
  const header = element('header', 'image-export-header');
  const heading = element('h2', 'image-export-title', tr('Tallenna kuva'));
  heading.id = `${id}-title`;
  const closeButton = element('button', 'image-export-close', '×');
  closeButton.type = 'button';
  closeButton.autofocus = true;
  closeButton.setAttribute('aria-label', tr('Sulje kuva'));
  header.append(heading, closeButton);

  const body = element('div', 'image-export-body');
  const image = element('img', 'image-export-image');
  image.src = url;
  image.alt = alt || tr('Ottelukuva');
  body.append(image);

  const footer = element('footer', 'image-export-footer');
  const hint = element('p', 'image-export-hint', tr('Puhelimessa voit painaa kuvaa pitkään ja valita tallennuksen. Tietokoneella voit ladata kuvatiedoston.'));
  hint.id = `${id}-hint`;
  const status = element('p', 'image-export-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  const actions = element('div', 'image-export-actions');
  const download = element('a', 'image-export-button image-export-download', tr('Lataa kuvatiedosto'));
  download.href = url;
  download.download = filename;
  actions.append(download);
  footer.append(hint, actions, status);
  dialog.append(header, body, footer);

  let closed = false, sharing = false, deferRelease = false, released = false, releaseScheduled = false;
  const release = () => {
    if (!closed || sharing || released || releaseScheduled) return;
    const revoke = () => {
      if (released) return;
      environment.URL.revokeObjectURL(url);
      released = true;
    };
    if (deferRelease) {
      releaseScheduled = true;
      // Do not revoke the resource while the browser is starting the download.
      environment.setTimeout(revoke, 60000);
    } else revoke();
  };
  const cleanup = () => {
    if (closed) return;
    closed = true;
    dialog.remove();
    if (openPreviews.get(document)?.dialog === dialog) openPreviews.delete(document);
    release();
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
  };
  const close = () => {
    if (closed) return;
    if (dialog.open) dialog.close();
    cleanup();
  };
  closeButton.addEventListener('click', close);
  dialog.addEventListener('close', cleanup);
  // The image context menu can hand saving to the browser independently of us.
  image.addEventListener('contextmenu', () => { deferRelease = true; });
  download.addEventListener('click', () => {
    deferRelease = true;
    status.textContent = tr('Lataus käynnistettiin. Tarkista selaimen lataukset.');
  });

  if (prepared) {
    const shareButton = element('button', 'image-export-button image-export-primary', tr('Tallenna tai jaa'));
    shareButton.type = 'button';
    shareButton.addEventListener('click', async () => {
      if (sharing || closed) return;
      sharing = true;
      shareButton.disabled = true;
      try {
        // The File already exists; this remains a direct trusted-click action.
        await prepared.navigator.share({ files: [prepared.file] });
      } catch (error) {
        if (error?.name !== 'AbortError' && !closed) {
          status.textContent = tr('Jakovalikkoa ei voitu avata. Voit painaa kuvaa pitkään tai ladata kuvatiedoston.');
        }
      } finally {
        sharing = false;
        if (!closed) shareButton.disabled = false;
        release();
      }
    });
    actions.append(shareButton);
  }

  const preview = { dialog, close };
  openPreviews.set(document, preview);
  document.body.append(dialog);
  try {
    dialog.showModal();
  } catch (error) {
    cleanup();
    throw error;
  }
  return preview;
}
