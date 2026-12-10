// The Theme tab: Nex-Theme inside Nex Tab. It builds a real Chrome theme for the window around this page
// (frame, tabs, toolbar, address bar) from a preset or one color. Chrome lets no extension recolor its
// window, so the theme is a small ZIP you load once from chrome://extensions. Loads when the tab first opens.
import '../styles/theme.css';
import { $, node, stage } from '../app';
import { put } from '../core/store';
import { loadAll, onRemoteChange } from '../later';
import { buildTheme } from '../theme/pack';
import { COLOR_KEYS, CONTRAST_TARGETS, DEFAULT_DESIGN, normalizeDesign, rgbToHex, type ColorKey, type Design } from '../theme/palette';
import { PRESETS } from '../theme/presets';

const KEY = 'ctheme';
const SEGS: [keyof Design, string, [string, string][]][] = [
  ['mode', 'Version', [['light', 'Light'], ['dark', 'Dark']]],
  ['contrast', 'Contrast', [['soft', 'Soft'], ['standard', 'Standard'], ['high', 'High']]],
  ['toolbar', 'Toolbar', [['tinted', 'Tinted'], ['neutral', 'Neutral']]],
  ['frame', 'Frame', [['flat', 'Flat'], ['gradient', 'Gradient'], ['grain', 'Texture']]],
];
const VIEWS = [['normal', 'Normal'], ['inactive', 'Inactive'], ['incognito', 'Incognito']] as const;
type View = (typeof VIEWS)[number][0];

const sect = (title: string, rows: string, attrs = '') => `<section class="sect"${attrs}><h3 class="sect-title">${title}</h3><div class="card">${rows}</div></section>`;
const group = (inner: string) => `<div class="group">${inner}</div>`;
const note = (text: string, attrs = '') => `<p class="note"${attrs}>${text}</p>`;
const radios = (name: string, label: string, list: readonly (readonly [string, string])[], cls = 'seg') =>
  `<div class="${cls}" role="radiogroup" aria-label="${label}">` +
  list.map(([v, l]) => `<input type="radio" name="${name}" id="${name}-${v}" value="${v}"><label for="${name}-${v}">${l}</label>`).join('') + '</div>';

const pane = $('pane-theme');
pane.innerHTML =
  sect('Chrome window',
    group('<div class="ct-win" id="ctWin" aria-hidden="true"><div class="ct-frame"><span class="ct-tab on">New Tab</span><span class="ct-tab">Inbox</span><span class="ct-tab">Docs</span></div>' +
      '<div class="ct-bar"><span class="ct-icons">‹ › ↻</span><span class="ct-omni">Search or type a URL</span></div><div class="ct-marks"><span>Docs</span><span>Design</span><span>Travel</span></div></div>' +
      note('A theme colors Chrome itself: the window frame, tabs, toolbar and address bar around this page.') +
      radios('ctView', 'Preview the window as', VIEWS, 'seg tight') +
      '<div class="row"><span class="note">Lowest text contrast</span><strong id="ctContrast">–</strong></div>')) +
  sect('Presets', group('<div class="ct-presets" id="ctPresets" role="radiogroup" aria-label="Presets"></div>')) +
  sect('Your theme',
    group('<label class="group-label" for="ctName">Name</label><input class="mini" id="ctName" type="text" maxlength="30" autocomplete="off">') +
    group('<div class="group-label">Color</div><div class="row"><label class="ct-seed"><input type="color" id="ctSeed" aria-label="Theme color"><code id="ctSeedHex"></code></label><button class="reset" id="ctMatch" type="button">Match this page</button></div>' +
      note('One color sets the whole theme. Match this page takes the color and light or dark look of your new tab.')) +
    SEGS.map(([key, label, list]) => group(`<div class="group-label">${label}</div>` + radios('ct-' + key, label, list))).join('') +
    group('<details class="ct-keys"><summary>Set any of the 24 colors by hand <span class="opt" id="ctSetCount"></span></summary><div class="ct-rows" id="ctRows"></div></details>')) +
  sect('Install',
    group('<button class="reset ct-dl" id="ctDownload" type="button">Download theme</button><p class="note" id="ctNote" aria-live="polite"></p>' +
      '<ol class="ct-steps"><li>Unzip the file into a folder you will keep.</li><li>Open <code>chrome://extensions</code> and turn on Developer mode.</li><li>Choose Load unpacked and pick the folder. The theme applies at once.</li></ol>' +
      note('To go back, open Customize Chrome from the side panel menu and choose Reset to default Chrome. Change the theme here and download again to update it.')) +
    group('<div class="row"><span class="note">No install: copy the frame color, then in Customize Chrome pick it as a custom color. Chrome makes its own theme from it.</span><button class="reset" id="ctCopy" type="button">Copy color</button></div>'));

for (const p of PRESETS) {
  const id = 'ctp-' + p.name.toLowerCase().replace(/\W+/g, '-');
  const label = node('label', { htmlFor: id, className: 'ct-chip' }, [node('i'), node('span', { textContent: p.name })]);
  (label.firstChild as HTMLElement).style.background = p.seed;
  $('ctPresets').append(node('input', { type: 'radio', name: 'ctPreset', id, value: p.name }), label);
}
$('ctRows').innerHTML = COLOR_KEYS.map((k) => `<code>${k}</code><input type="color" data-ck="${k}" aria-label="${k}"><button class="reset" type="button" data-auto="${k}">Auto</button>`).join('');

/* ---------- State ---------- */
let design: Design = normalizeDesign(DEFAULT_DESIGN);
let view: View = 'normal';
let built: Awaited<ReturnType<typeof buildTheme>> | null = null;
let token = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function update(patch: Partial<Design>, save = true): void {
  design = normalizeDesign({ ...design, ...patch });
  if (save) put(KEY, design, 400);
  sync();
  clearTimeout(timer);
  timer = setTimeout(build, 60);
}

function sync(): void {
  for (const [key] of SEGS) pane.querySelectorAll<HTMLInputElement>(`input[name="ct-${key}"]`).forEach((r) => (r.checked = r.value === design[key]));
  const preset = PRESETS.find((p) => p.name === design.name && p.seed === design.seed);
  pane.querySelectorAll<HTMLInputElement>('input[name="ctPreset"]').forEach((r) => (r.checked = r.value === preset?.name));
  pane.querySelectorAll<HTMLInputElement>('input[name="ctView"]').forEach((r) => (r.checked = r.value === view));
  if (document.activeElement !== $('ctName')) $<HTMLInputElement>('ctName').value = design.name;
  $<HTMLInputElement>('ctSeed').value = design.seed;
  $('ctSeedHex').textContent = design.seed;
  $('ctSeed').parentElement!.style.setProperty('--ct-seed', design.seed);
  const n = Object.keys(design.overrides).length;
  $('ctSetCount').textContent = n ? `${n} set` : '';
  pane.querySelectorAll<HTMLButtonElement>('[data-auto]').forEach((b) => (b.disabled = !(b.dataset.auto! in design.overrides)));
}

async function build(): Promise<void> {
  const mine = ++token;
  const theme = await buildTheme(design);
  if (mine !== token) return; // a newer change is already building
  built = theme;
  paint();
}

function paint(): void {
  if (!built) return;
  const c = built.colors, win = $('ctWin');
  const hex = (k: ColorKey) => rgbToHex(c[k]);
  const suffix = view === 'normal' ? '' : view === 'inactive' ? '_inactive' : '_incognito';
  win.style.setProperty('--ct-frame', hex(('frame' + suffix) as ColorKey));
  win.style.setProperty('--ct-bgtab-text', hex(('tab_background_text' + suffix) as ColorKey));
  for (const k of ['toolbar', 'tab_text', 'toolbar_text', 'toolbar_button_icon', 'bookmark_text', 'omnibox_background', 'omnibox_text'] as const) win.style.setProperty('--ct-' + k, hex(k));
  win.dataset.frame = design.frame;
  const r = built.lowest.ratio;
  $('ctContrast').textContent = r.toFixed(1) + ':1';
  $('ctContrast').title = `${built.lowest.fg} on ${built.lowest.bg}. Main text aims for ${CONTRAST_TARGETS[design.contrast].text}:1 at this contrast level.`;
  $('ctDownload').textContent = `Download theme (${(built.zip.length / 1024).toFixed(1)} KB)`;
  pane.querySelectorAll<HTMLInputElement>('[data-ck]').forEach((el) => {
    if (document.activeElement !== el) el.value = hex(el.dataset.ck as ColorKey);
  });
}

/* ---------- Events ---------- */
pane.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.name === 'ctPreset') {
    const p = PRESETS.find((x) => x.name === el.value);
    if (p) update({ ...p, overrides: {} });
  } else if (el.name === 'ctView') {
    view = el.value as View;
    paint();
  } else if (el.name?.startsWith('ct-')) update({ [el.name.slice(3)]: el.value });
});
pane.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'ctSeed') update({ seed: el.value });
  else if (el.id === 'ctName') update({ name: el.value });
  else if (el.dataset.ck) update({ overrides: { ...design.overrides, [el.dataset.ck]: el.value } });
});
pane.addEventListener('click', (e) => {
  const auto = (e.target as HTMLElement).closest<HTMLElement>('[data-auto]');
  if (!auto) return;
  const overrides = { ...design.overrides };
  delete overrides[auto.dataset.auto as ColorKey];
  update({ overrides });
});

/** The page's accent color and whether the page looks dark, read from the styles on screen. */
function pageLook(): { seed: string; mode: Design['mode'] } {
  const probe = node('span', { hidden: true });
  stage.append(probe);
  const read = (v: string) => {
    probe.style.color = v;
    const m = getComputedStyle(probe).color.match(/[\d.]+/g) ?? ['0', '0', '0'];
    return m.slice(0, 3).map((x) => Math.round(Number(x))) as [number, number, number];
  };
  const accent = read('var(--accent)'), ink = read('var(--ink)');
  probe.remove();
  return { seed: rgbToHex(accent), mode: ink[0] + ink[1] + ink[2] > 382 ? 'dark' : 'light' };
}
$('ctMatch').addEventListener('click', () => {
  update({ ...pageLook(), name: 'My Nex Tab', overrides: {} });
  $('ctNote').textContent = 'Matched to this page. Download it to use it in Chrome.';
});

$('ctDownload').addEventListener('click', async () => {
  clearTimeout(timer);
  await build();
  if (!built) return;
  const url = URL.createObjectURL(new Blob([built.zip as BlobPart], { type: 'application/zip' }));
  const a = node('a', { href: url, download: built.slug + '.zip' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  $('ctNote').textContent = `Saved ${built.slug}.zip. Unzip it, then load the folder as below.`;
});
$('ctCopy').addEventListener('click', async () => {
  if (!built) return;
  const hex = rgbToHex(built.colors.frame);
  const ok = await navigator.clipboard?.writeText(hex).then(() => true, () => false);
  $('ctNote').textContent = ok ? `Copied ${hex}.` : `The frame color is ${hex}.`;
});

/** The design is one small chrome.storage.sync item, so it follows you to your other computers. */
function take(value: unknown): void {
  design = normalizeDesign(value ?? DEFAULT_DESIGN);
  sync();
  void build();
}
onRemoteChange((changes) => {
  if (KEY in changes) take(changes[KEY]);
});
sync();
void build();
void loadAll().then((all) => {
  if (all?.[KEY]) take(all[KEY]);
});
