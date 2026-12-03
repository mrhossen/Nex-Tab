// Your own lines: lines you write yourself, a different one each day.
import { btn, dayKey, field, grow, kick, mk, parseDay, put, str, type Face } from '../kit';

const shift: Record<string, number> = {};
const face: Face = {
  clean: (d) => ({ text: str(d.text, 1000) }),
  tick: 'min',
  draw(card, w, ctx) {
    const lines = (w.d.text as string).split('\n').map((l) => l.trim()).filter(Boolean), z = card.dataset.z;
    if (!lines.length) return put(card, kick('Your own lines'), z !== 'p' && grow(), btn('w-btn2', 'Write your lines', () => ctx.edit(w)));
    const day = Math.floor(+parseDay(dayKey()) / 864e5), n = lines.length;
    const text = lines[(((day + (shift[w.id] ?? 0)) % n) + n) % n];
    const next = n > 1 && btn('w-link', z === 'p' ? 'Next' : 'Show another', () => {
      shift[w.id] = (shift[w.id] ?? 0) + 1;
      ctx.redraw(w, '.w-link');
    });
    const q = w.v === 'quote' && mk('div', 'nw-q', '“');
    if (z === 'p') return put(card, q, mk('div', 'nw-t nw-el nw-grow', text), next);
    put(card, q || kick('Line of the day'), mk('div', 'nw-line', text), grow(), next);
  },
  edit(box, w, ctx) {
    const ta = field({ value: w.d.text as string, maxLength: 1000, placeholder: 'Write a few lines, one per line. A different one shows each day.' }, 'Your lines, one per line', 'textarea');
    put(box, ta, btn('w-btn2 primary', 'Save', () => {
      w.d.text = ta.value;
      ctx.save(w);
      ctx.redraw(w);
      ctx.close(w);
    }));
  },
};
export default face;
