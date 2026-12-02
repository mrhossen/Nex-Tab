// Themes: a theme is the look part of the settings (style, colors, background, tone, bookmark style),
// with an optional separate look for dark mode. Twelve come built in; you can save up to 12 of your own,
// which sync as one small item, and move any theme between computers as a file.
import { $, app, node, setSettings, stage } from '../app';
import { DEFAULTS, readSettings, type Settings } from '../core/settings';
import { put } from '../core/store';

export const THEME_KEYS = ['theme', 'scheme', 'tone', 'seed', 'split', 'bg', 'wall', 'bgD', 'wallD', 'strength', 'dim', 'tod', 'photoTint', 'bmShape', 'bmFill', 'greetFont'] as const;
export type Theme = Pick<Settings, (typeof THEME_KEYS)[number]>;
export const MAX_THEMES = 12;

const pick = (s: Settings): Theme => Object.fromEntries(THEME_KEYS.map((k) => [k, s[k]])) as Theme;
/** A complete, checked theme from anything, with the defaults filling the gaps. */
export const readTheme = (raw: unknown): Theme => pick(readSettings({ ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) }));
const same = (a: Theme, b: Theme) => THEME_KEYS.every((k) => a[k] === b[k]);

/** Built-in themes. The two colors draw the chip: page, then accent. */
export const PRESETS: [string, Partial<Theme>, string, string][] = [
  ['Minimal', {}, '#f3f4f7', '#3157e0'],
  ['Glass', { theme: 'glass' }, '#c7d0ff', '#3157e0'],
  ['True black', { tone: 'black', scheme: 'dark' }, '#000000', '#8aa4ff'],
  ['High contrast', { tone: 'contrast' }, '#ffffff', '#000000'],
  ['Paper', { scheme: 'light', seed: '#b4532a' }, '#f6efe9', '#b4532a'],
  ['Midnight', { theme: 'glass', scheme: 'dark', bg: 'aurora', wall: '4' }, '#2a1a4a', '#c59bff'],
  ['Ocean', { theme: 'glass', bg: 'swirl', wall: '2', seed: '#0e7490' }, '#bfe7ef', '#0e7490'],
  ['Sunset', { theme: 'glass', bg: 'gradient', wall: '3', seed: '#e4572e' }, '#ffd6c2', '#e4572e'],
  ['Forest', { theme: 'glass', bg: 'bokeh', wall: '5', seed: '#2f7d4f' }, '#cfe8d2', '#2f7d4f'],
  ['Lavender', { theme: 'glass', bg: 'halo', wall: '11', seed: '#7c5cc4' }, '#e3dcf5', '#7c5cc4'],
  ['Day and night', { theme: 'glass', split: true, bg: 'glow', wall: '7', bgD: 'nebula', wallD: '6' }, '#efe5d3', '#1c2340'],
  ['Nebula', { theme: 'glass', bg: 'nebula' }, '#1d1240', '#d58cff'],
];

/* ---------- Your themes ---------- */
type Mine = { n: string; t: Theme };
let mine: Mine[] = [];
const cleanName = (v: unknown, fallback: string) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 24) : '') || fallback;
export function readMine(raw: unknown): Mine[] {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as { list?: unknown }).list) ? (raw as { list: unknown[] }).list : [];
  return list.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').slice(0, MAX_THEMES)
    .map((x, i) => ({ n: cleanName(x.n, `Theme ${i + 1}`), t: readTheme(x.t) }));
}
const saveMine = () => put('themes', { list: mine });
export const themesForBackup = () => ({ list: mine });

const apply = (t: Partial<Theme>) => setSettings(readTheme(t));
const say = (text: string) => ($('themeNote').textContent = text);

export function renderThemes(): void {
  const now = pick(app.s);
  const grid = $('presets');
  grid.replaceChildren(
    ...PRESETS.map(([name, t, bg, acc]) => {
      const b = node('button', { type: 'button', className: 'preset' }, [node('span', { className: 'preset-chip' }), name]);
      b.style.setProperty('--p-bg', bg);
      b.style.setProperty('--p-acc', acc);
      b.setAttribute('aria-pressed', String(same(now, readTheme(t))));
      b.addEventListener('click', () => {
        apply(t);
        say(`${name} applied.`);
      });
      return b;
    }),
  );
  const list = $('myThemes');
  list.replaceChildren(
    ...mine.map((m, i) => {
      const name = node('input', { className: 'mini grow', type: 'text', value: m.n, maxLength: 24, autocomplete: 'off' });
      name.setAttribute('aria-label', 'Theme name');
      name.addEventListener('change', () => {
        m.n = cleanName(name.value, m.n);
        name.value = m.n;
        saveMine();
      });
      const btn = (text: string, label: string, fn: () => void) => {
        const b = node('button', { type: 'button', className: 'reset', textContent: text });
        b.setAttribute('aria-label', `${label} ${m.n}`);
        b.addEventListener('click', fn);
        return b;
      };
      const row = node('div', { className: 'row theme-row' }, [
        name,
        btn('Use', 'Use', () => {
          apply(m.t);
          say(`${m.n} applied.`);
        }),
        btn('Copy', 'Copy', () => {
          if (mine.length >= MAX_THEMES) return say(`${MAX_THEMES} themes is the limit. Delete one first.`);
          mine.splice(i + 1, 0, { n: cleanName(`${m.n} copy`, m.n), t: { ...m.t } });
          saveMine();
          renderThemes();
        }),
        btn('Export', 'Export', () => download(m.n, m.t)),
        btn('Delete', 'Delete', () => {
          mine.splice(i, 1);
          saveMine();
          renderThemes();
          say(`Deleted ${m.n}.`);
        }),
      ]);
      if (same(now, m.t)) row.dataset.on = '';
      return row;
    }),
  );
  list.hidden = !mine.length;
  ($('themeSave') as HTMLButtonElement).disabled = mine.length >= MAX_THEMES;
  checkContrast();
}

function download(name: string, t: Theme): void {
  const data = JSON.stringify({ app: 'Nex Tab', kind: 'theme', v: 1, name, theme: t }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const file = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme';
  const a = node('a', { href: url, download: `${file}.nextheme.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  say(`Saved ${file}.nextheme.json.`);
}

export function initThemes(): void {
  void chrome.storage?.sync?.get('themes').then((r) => {
    mine = readMine(r.themes);
    renderThemes();
  });
  $('themeSave').addEventListener('click', () => {
    if (mine.length >= MAX_THEMES) return;
    let n = 1;
    while (mine.some((m) => m.n === `My theme ${n}`)) n++;
    mine.push({ n: `My theme ${n}`, t: pick(app.s) });
    saveMine();
    renderThemes();
    say(`Saved as My theme ${n}. Click the name to rename it.`);
    ($('myThemes').lastElementChild?.querySelector('input') as HTMLInputElement | null)?.focus();
  });
  $('themeExport').addEventListener('click', () => download('My Nex Tab theme', pick(app.s)));
  $('themeImport').addEventListener('click', () => $('themeInput').click());
  $('themeInput').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      if (file.size > 64 * 1024) throw new Error('too big');
      const data = JSON.parse(await file.text());
      if (!data || data.app !== 'Nex Tab' || data.kind !== 'theme' || !data.theme || typeof data.theme !== 'object') throw new Error('not a theme');
      const t = readTheme(data.theme), n = cleanName(data.name, 'Imported theme');
      if (mine.length < MAX_THEMES) {
        mine.push({ n, t });
        saveMine();
      }
      apply(t);
      say(mine.length <= MAX_THEMES && mine.some((m) => m.t === t) ? `Imported ${n} and added it to your themes.` : `Applied ${n}. Your themes are full, so it was not saved.`);
    } catch {
      say('That file is not a Nex Tab theme.');
    }
  });
  chrome.storage?.onChanged?.addListener((ch, area) => {
    if (area !== 'sync' || !ch.themes) return;
    mine = readMine(ch.themes.newValue);
    renderThemes();
  });
}

/* ---------- Contrast check: the main button's text on your color ---------- */
let probeCtx: CanvasRenderingContext2D | null = null;
export function rgbOf(css: string): [number, number, number] {
  probeCtx ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  if (!probeCtx) return [0, 0, 0];
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.fillStyle = css;
  probeCtx.fillRect(0, 0, 1, 1);
  const [r, g, b] = probeCtx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}
const lum = ([r, g, b]: number[]) => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
export const contrast = (a: string, b: string): number => {
  const [x, y] = [lum(rgbOf(a)), lum(rgbOf(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
function checkContrast(): void {
  const note = $('seedNote');
  if (!app.s.seed) {
    note.textContent = 'Buttons, switches and links use the built-in blue.';
    return;
  }
  const probe = node('span', { hidden: true });
  probe.style.color = 'var(--accent)';
  stage.append(probe);
  const accent = getComputedStyle(probe).color;
  probe.style.color = 'var(--bg)';
  const bg = getComputedStyle(probe).color;
  probe.remove();
  const dark = stage.dataset.scheme === 'dark' || (!stage.dataset.scheme && matchMedia('(prefers-color-scheme: dark)').matches);
  const onButton = contrast(accent, dark ? '#0e1014' : '#ffffff');
  const onPage = contrast(accent, bg);
  note.textContent =
    onButton < 4.5 || onPage < 3
      ? `Low contrast: ${onButton.toFixed(1)} to 1 on buttons. Try a deeper or brighter color.`
      : `Readable: ${onButton.toFixed(1)} to 1 on buttons. Nex Tab adjusts your color for light and dark.`;
  note.classList.toggle('warn', onButton < 4.5 || onPage < 3);
}
