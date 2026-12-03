// Calculator: the answer shows as you type. Enter keeps the sum; Medium and Large keep the last 6.
import './more.css';
import { arr, btn, col, grow, kick, mk, put, row, s, str, type Face } from '../kit';
import { calc, show } from './calc';

type D = { hist: { q: string; a: string }[] };
const KEYS = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '%', '='];
let text = '';
const face: Face = {
  clean: (d) => ({ hist: arr(d.hist).map((h) => ({ q: str(h.q, 60), a: str(h.a, 40) })).filter((h) => h.q && h.a).slice(0, 6) }),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, keys = w.v === 'keys' && (z === 'm' || z === 'l');
    const f = Object.assign(mk('input', 'nw-calc-in'), { value: text, placeholder: z === 'p' ? '18% of 240' : '5 kg in lb', autocomplete: 'off', spellcheck: false });
    f.setAttribute('aria-label', 'Sum');
    const out = mk('output', 'nw-calc-out');
    out.setAttribute('aria-live', 'polite');
    const answer = () => {
      const r = calc(text);
      return r ? show(r.v) + (r.u ? ' ' + r.u : '') : '';
    };
    const paint = () => (out.textContent = answer() ? '= ' + answer() : text ? '…' : '');
    const keep = () => {
      const a = answer();
      if (!a) return;
      d.hist = [{ q: text, a }, ...d.hist.filter((h) => h.q !== text)].slice(0, 6);
      text = a.replace(/,/g, '').replace(/ .*/, '');
      ctx.save(w);
      ctx.redraw(w, '.nw-calc-in');
    };
    f.addEventListener('input', () => ((text = f.value), paint()));
    f.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) keep();
      else if (e.key === 'Escape' && text) {
        e.stopPropagation();
        text = f.value = '';
        paint();
      }
    });
    paint();
    const hist = (n: number) => col('nw-calc-h', ...d.hist.slice(0, n).map((h) => {
      const b = btn('nw-calc-row', '', () => ((text = h.q), ctx.redraw(w, '.nw-calc-in')), `Use ${h.q} again`);
      b.append(mk('span', 'nw-el', h.q), mk('b', '', h.a));
      return b;
    }));
    if (z === 'p') return put(card, kick('Sum'), col('nw-grow', f), out);
    if (z === 's') return put(card, kick('Calculator'), f, out, s('Try 72 f in c', 'nw-calc-tip'));
    if (!keys) return put(card, row('', kick('Calculator'), grow(), out), f, d.hist.length ? hist(z === 'l' ? 6 : 3) : s('Sums, 18% of 240, 5 kg in lb, 72 f in c.'));
    const pad = mk('div', 'nw-keys');
    for (const k of KEYS) pad.append(btn(k === '=' ? 'nw-key eq' : /[÷×−+]/.test(k) ? 'nw-key op' : 'nw-key', k, () => {
      if (k === '=') return keep();
      text = k === 'C' ? '' : text + (k === '−' ? '-' : k);
      f.value = text;
      paint();
    }));
    if (z === 'm') return card.classList.add('nw-calc-m'), put(card, col('nw-grow', f, out, hist(2)), pad);
    put(card, f, out, pad, hist(2));
  },
};
export default face;
