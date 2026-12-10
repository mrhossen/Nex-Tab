// Colors: up to 12 saved colors. Press one to copy it as HEX, RGB or HSL. Pick from screen uses Chrome's own
// eyedropper (the EyeDropper API), which reads only the one pixel you click and only when you click.
import './w-colors.css';
import { btn, field, grow, kick, mk, onEnter, put, row, s, type Ctx, X, type Face, type Widget } from '../kit';
import { seg } from '../widgets';

type D = { list: string[]; f: 'hex' | 'rgb' | 'hsl' };
const MAX = 12, HEX = /^#[0-9a-f]{6}$/;
type Dropper = { open: () => Promise<{ sRGBHex: string }> };
const Eye = (globalThis as unknown as { EyeDropper?: new () => Dropper }).EyeDropper;

/** A color as #rrggbb, from #rgb, #rrggbb or rgb(r, g, b). Null if it is none of these. */
export function toHex(v: string): string | null {
  const t = v.trim().toLowerCase(), m = t.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/);
  if (m) return [m[1], m[2], m[3]].some((x) => +x > 255) ? null : '#' + [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('');
  const h = t.startsWith('#') ? t : '#' + t;
  if (/^#[0-9a-f]{3}$/.test(h)) return '#' + [...h.slice(1)].map((c) => c + c).join('');
  return HEX.test(h) ? h : null;
}
/** The color written the way it is copied. */
export function fmt(hex: string, f: D['f']): string {
  if (f === 'hex') return hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (f === 'rgb') return `rgb(${r}, ${g}, ${b})`;
  const [R, G, B] = [r / 255, g / 255, b / 255], hi = Math.max(R, G, B), lo = Math.min(R, G, B), l = (hi + lo) / 2, c = hi - lo;
  const sat = c ? c / (1 - Math.abs(2 * l - 1)) : 0;
  const hue = !c ? 0 : hi === R ? ((G - B) / c + 6) % 6 : hi === G ? (B - R) / c + 2 : (R - G) / c + 4;
  return `hsl(${Math.round(hue * 60)}, ${Math.round(sat * 100)}%, ${Math.round(l * 100)}%)`;
}
function add(w: Widget, ctx: Ctx, hex: string | null): void {
  const d = w.d as D;
  if (!hex) return;
  d.list = [hex, ...d.list.filter((c) => c !== hex)].slice(0, MAX);
  ctx.save(w);
  ctx.redraw(w);
}
const pick = (w: Widget, ctx: Ctx, cls = 'w-btn2') => !!Eye && btn(cls + ' cw-pick', 'Pick from screen', () => {
  if (!ctx.demo) void new Eye().open().then((r) => add(w, ctx, toHex(r.sRGBHex)), () => {});
});

const face: Face = {
  clean: (raw) => ({
    list: [...new Set((Array.isArray(raw.list) ? raw.list : []).filter((c): c is string => typeof c === 'string' && HEX.test(c)))].slice(0, MAX),
    f: raw.f === 'rgb' || raw.f === 'hsl' ? raw.f : 'hex',
  }),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, say = mk('div', 'nw-s nw-el cw-say');
    say.setAttribute('aria-live', 'polite');
    const sw = (c: string, code = false) => {
      const b = btn('cw-sw' + (code ? ' code' : ''), '', () => {
        const text = fmt(c, d.f);
        if (!ctx.demo) void navigator.clipboard.writeText(text).then(() => (say.textContent = `Copied ${text}`), () => (say.textContent = text));
      }, `Copy ${fmt(c, d.f)}`);
      b.style.setProperty('--c', c);
      if (code) b.append(mk('i'), mk('span', 'nw-el', fmt(c, d.f)));
      return b;
    };
    const codes = w.v === 'list';
    if (!d.list.length) return put(card, kick('Colors'), z !== 'p' && s('Save the colors you use. Press one to copy it.'), grow(), pick(w, ctx) || btn('w-btn2', 'Add a color', () => ctx.edit(w)));
    if (z === 'p') {
      const plus = pick(w, ctx, 'cw-plus');
      if (plus) {
        plus.textContent = '+';
        plus.setAttribute('aria-label', 'Pick a color from the screen');
      }
      return put(card, row('nw-fill nw-gap', row('nw-grow cw-row', ...d.list.slice(0, plus ? 5 : 6).map((c) => sw(c))), plus));
    }
    const n = z === 's' ? (codes ? 4 : 6) : z === 'm' ? (codes ? 6 : 12) : 12;
    put(card, kick('Colors'), mk('div', 'nw-grow ' + (codes ? 'nw-two cw-codes' : 'cw-grid'), ...d.list.slice(0, n).map((c) => sw(c, codes))), say);
    if (z === 'l') put(card, row('', pick(w, ctx), grow(), btn('w-link', 'Edit', () => ctx.edit(w))));
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = (sel: string) => (ctx.redraw(w), ctx.edit(w)?.querySelector<HTMLElement>(sel)?.focus());
    const list = mk('ul', 'w-list');
    d.list.forEach((c, i) => {
      const x = btn('w-x', '', () => {
        d.list.splice(i, 1);
        ctx.save(w);
        again('.cw-in');
      }, `Remove ${c}`);
      x.innerHTML = X;
      const dot = mk('i', 'cw-dot');
      dot.style.background = c;
      list.append(mk('li', 'w-item', dot, mk('span', 'nw-grow', fmt(c, d.f)), x));
    });
    const wheel = Object.assign(mk('input', 'cw-wheel'), { type: 'color', value: d.list[0] ?? '#5b8def' });
    wheel.setAttribute('aria-label', 'Choose a color');
    const text = field({ placeholder: '#5b8def or rgb(91, 141, 239)', spellcheck: false, className: 'w-field cw-in' }, 'Color code');
    const err = mk('p', 'nw-s');
    const save = () => {
      const hex = text.value.trim() ? toHex(text.value) : wheel.value;
      if (!hex) return (err.textContent = 'Type a color such as #5b8def.');
      add(w, ctx, hex);
      again('.cw-in');
    };
    onEnter(text, save);
    put(box, d.list.length > 0 && list, d.list.length >= MAX ? s(`${MAX} colors is the limit. The oldest goes when you add one.`) : '', row('', wheel, text), row('', btn('w-btn2 primary', 'Add', save), pick(w, ctx), err),
      kick('Copy as'), seg('cw-f', 'Copy as', [['hex', 'HEX'], ['rgb', 'RGB'], ['hsl', 'HSL']], d.f, (v) => {
        d.f = v as D['f'];
        ctx.save(w);
        ctx.redraw(w);
        ctx.edit(w);
      }));
  },
};
export default face;

