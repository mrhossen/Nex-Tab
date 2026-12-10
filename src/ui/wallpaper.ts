// The wallpaper controls in the Look tab: your photos, Fit, focus point, Blur, Change photo, the dark mode
// photo, and the Daily photo choice. Loaded with the settings panel, as its own small file.
import '../styles/wallpaper.css';
import { $, app, node, photoNow } from '../app';
import { setSettings, toPhoto } from '../save';
import { CHOICES, PRESETS } from '../core/settings';
import { loadBrowse } from '../lazy';
import { addPhoto, creditLine, MAX_PHOTOS, removePhoto, urlOf } from './photo';
import { readySrc } from './ready';

const seg = (key: 'wpFit' | 'wpRotate', label: string) =>
  `<div class="group-label">${label}</div><div class="seg" role="radiogroup" aria-label="${label}">` +
  CHOICES[key].map(([v, l]) => `<input type="radio" name="set-${key}" id="set-${key}-${v}" value="${v}" data-key="${key}"><label for="set-${key}-${v}">${l}</label>`).join('') + '</div>';
const X = '<svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m2.5 2.5 5 5M7.5 2.5l-5 5"/></svg>';

let mounted = false;
export function mount(): void {
  if (mounted) return;
  mounted = true;
  $('wpBox').innerHTML =
    '<div class="group-label">Ready-made photos</div><div class="wp-lib wp-pre" id="wpPresets" role="radiogroup" aria-label="Ready-made photos">' +
    PRESETS.map(([v, name]) => `<input type="radio" name="wpPre" id="wpre-${v}" value="${v}"><label for="wpre-${v}" class="wp-th" title="${name}"><span class="vh">${name}</span></label>`).join('') + '</div>' +
    `<div class="group-label">Your photos <span class="opt">Up to ${MAX_PHOTOS}</span></div>` + '<div class="wp-lib" id="wpLib" role="radiogroup" aria-label="Your photos"></div>' +
    '<p class="note" id="photoNote" aria-live="polite"></p><p class="note" id="wpCredit" hidden><a target="_blank" rel="noopener noreferrer"></a></p><input type="file" id="photoInput" accept="image/*" multiple hidden>' +
    '<div class="row" id="wpDarkRow"><label class="group-label" for="wpDarkOn">Use this photo in dark mode</label><span class="switch"><input type="checkbox" id="wpDarkOn"><span></span></span></div>' +
    '<div class="wp-sub" data-wp-only>' + seg('wpFit', 'Fit') + '</div>' +
    '<div class="wp-sub" data-wp-only id="wpFocusBox"><div class="group-label">Focus point</div><div class="wp-focus" id="wpFocus" role="slider" tabindex="0" aria-label="Focus point. Use the arrow keys to move it."><span class="wp-dot" id="wpDot"></span></div>' +
    '<p class="note">Click the part of the photo that should stay in view on any screen size.</p></div>' +
    '<div class="wp-sub" data-wp-only><label class="group-label" for="wpBlur">Blur <output id="wpBlurOut" for="wpBlur">0 px</output></label><input type="range" id="wpBlur" min="0" max="20" step="2" value="0" data-key="wpBlur"></div>' +
    '<div class="wp-sub" id="wpRotateBox">' + seg('wpRotate', 'Change photo') + '<p class="note">Each day, or each new tab, shows the next of your photos.</p></div>';

  const input = $<HTMLInputElement>('photoInput');
  $('wpMinimal').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    let msg = '', last = -1;
    say('Adding your photo…');
    for (const f of files) {
      if (app.lib.length >= MAX_PHOTOS) {
        msg = `${MAX_PHOTOS} photos is the limit. Remove one to add another.`;
        break;
      }
      last = await addPhoto(f).catch(() => ((msg = 'That file could not be read as an image.'), last));
    }
    if (last >= 0) toPhoto({ wpPick: last, wpPre: '' });
    say(msg);
    sync();
  });

  $('wpLib').addEventListener('change', (e) => setSettings({ wpPick: Number((e.target as HTMLInputElement).value), wpPre: '' }));
  PRESETS.forEach(([v]) => $(`wpre-${v}`).nextElementSibling!.setAttribute('style', `background-image:url("${readySrc(v)}")`));
  $('wpPresets').addEventListener('change', (e) => setSettings({ wpPre: (e.target as HTMLInputElement).value as typeof app.s.wpPre, potd: false }));
  // Daily photo: Off, Wikimedia's picture of the day, or a category. Choosing one turns Glass with Photo on.
  $('daily').addEventListener('change', (e) => {
    const v = (e.target as HTMLSelectElement).value;
    if (v === 'off') setSettings({ potd: false });
    else toPhoto({ potd: true, daily: (v === 'potd' ? '' : v) as typeof app.s.daily });
  });
  document.querySelectorAll('[data-browse]').forEach((b) => b.addEventListener('click', () => void loadBrowse().then((m) => m.open())));
  $('wpDarkOn').addEventListener('change', (e) => setSettings({ wpDark: (e.target as HTMLInputElement).checked ? app.s.wpPick : -1 }));

  // Focus point: click or drag on the small copy, or use the arrow keys (Shift moves further).
  const box = $('wpFocus');
  const at = (e: PointerEvent) => {
    const r = box.getBoundingClientRect(), c = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
    setSettings({ wpX: c(((e.clientX - r.left) / r.width) * 100), wpY: c(((e.clientY - r.top) / r.height) * 100) });
  };
  box.addEventListener('pointerdown', (e) => {
    box.setPointerCapture(e.pointerId);
    at(e);
  });
  box.addEventListener('pointermove', (e) => box.hasPointerCapture(e.pointerId) && at(e));
  box.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 2, k = e.key;
    const dx = k === 'ArrowRight' ? step : k === 'ArrowLeft' ? -step : 0, dy = k === 'ArrowDown' ? step : k === 'ArrowUp' ? -step : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    setSettings({ wpX: Math.min(100, Math.max(0, app.s.wpX + dx)), wpY: Math.min(100, Math.max(0, app.s.wpY + dy)) });
  });
  app.listeners.add(sync);
  sync();
}

let note = '';
function say(msg: string): void {
  note = msg;
  sync();
}

const where = (v: number, lo: string, hi: string) => (v < 34 ? lo : v > 66 ? hi : '');
let libKey = '-';
function sync(): void {
  const s = app.s, lib = app.lib, now = photoNow();
  // Thumbnails are rebuilt only when the photos change, so keyboard focus stays put.
  const key = lib.map((m) => m.id).join();
  if (key !== libKey) {
    libKey = key;
    const kids: Node[] = lib.flatMap((m, i) => {
      const r = node('input', { type: 'radio', name: 'wpPick', id: 'wp-' + i, value: String(i) });
      const th = node('label', { htmlFor: r.id, className: 'wp-th', title: m.credit?.title || `Photo ${i + 1}` });
      th.style.backgroundColor = m.avg;
      void urlOf(m).then((u) => u && th.style.setProperty('background-image', `url("${u}")`));
      const x = node('button', { type: 'button', className: 'wp-x', innerHTML: X });
      x.setAttribute('aria-label', `Remove photo ${i + 1}`);
      x.addEventListener('click', (e) => {
        e.preventDefault();
        void removePhoto(i).then(() => say(''));
      });
      th.append(x);
      return [r, th];
    });
    if (lib.length < MAX_PHOTOS) {
      const add = node('button', { type: 'button', className: 'wp-add', innerHTML: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 4v10M4 9h10"/></svg>' });
      add.setAttribute('aria-label', 'Add a photo');
      add.addEventListener('click', () => $('photoInput').click());
      kids.push(add);
    }
    $('wpLib').replaceChildren(...kids);
  }
  lib.forEach((_, i) => {
    $<HTMLInputElement>('wp-' + i).checked = !s.wpPre && !s.potd && i === Math.min(s.wpPick, lib.length - 1);
    $('wp-' + i).nextElementSibling!.toggleAttribute('data-dark', i === s.wpDark);
  });
  $('photoNote').textContent = note || (s.potd ? 'Daily photo is on, so it shows instead of your photos. ' : '') +
    (lib.length ? `${lib.length} of ${MAX_PHOTOS} photos. Each is shrunk to fit the screen and stays on this computer.` : `None yet. Add up to ${MAX_PHOTOS} with +, or browse free photos; they stay on this computer.`);
  // A photo from Wikimedia Commons keeps its credit, with a link to its page there.
  const credit = (!s.wpPre && !s.potd && lib[Math.min(s.wpPick, lib.length - 1)]?.credit) || null, link = $('wpCredit').firstChild as HTMLAnchorElement;
  $('wpCredit').hidden = !credit;
  if (credit) Object.assign(link, { href: credit.url, textContent: creditLine(credit) });
  $<HTMLSelectElement>('daily').value = s.potd ? s.daily || 'potd' : 'off';
  const ready = !s.potd && (s.wpPre || (lib.length ? '' : 'dusk'));
  PRESETS.forEach(([v]) => ($<HTMLInputElement>(`wpre-${v}`).checked = ready === v));
  $('wpDarkRow').hidden = lib.length < 2 || s.potd || !!ready;
  $<HTMLInputElement>('wpDarkOn').checked = s.wpDark >= 0 && s.wpDark === s.wpPick;
  $('wpRotateBox').hidden = lib.length < 2 || s.potd || !!ready;
  document.querySelectorAll<HTMLElement>('#wpBox [data-wp-only]').forEach((el) => (el.hidden = !now));
  $('wpFocusBox').hidden = !now || s.wpFit !== 'fill';
  $('wpBox').querySelectorAll<HTMLInputElement>('input[data-key]').forEach((el) => {
    const v = String(s[el.dataset.key as 'wpFit']);
    if (el.type === 'radio') el.checked = el.value === v;
    else el.value = v;
  });
  $('wpBlurOut').textContent = s.wpBlur + ' px';
  if (now) void urlOf(now).then((u) => u && $('wpFocus').style.setProperty('background-image', `url("${u}")`));
  const dot = $('wpDot').style;
  dot.left = s.wpX + '%';
  dot.top = s.wpY + '%';
  $('wpFocus').setAttribute('aria-valuetext', [where(s.wpY, 'Top', 'Bottom'), where(s.wpX, 'left', 'right')].filter(Boolean).join(' ').replace(/^./, (c) => c.toUpperCase()) || 'Center');
}
