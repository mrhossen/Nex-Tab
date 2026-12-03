// Quote or word: a new one each day, the same all day. They ship with the widget, so it works offline. Each list
// is its own small file that loads only for its design. "Show another" moves to the next one.
import './more.css';
import { btn, col, grow, kick, mk, put, row, s, type Face } from '../kit';

type D = { skip: number; day: string };
const lists: Record<string, Promise<string[]>> = {};
const load = (v: string) => (lists[v] ??= (v === 'word' ? import('./wd-words') : import('./wd-quotes')).then((m) => m.default.split('\n')));
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const face: Face = {
  tick: 'min',
  clean: (d) => ({ skip: typeof d.skip === 'number' && Number.isFinite(d.skip) ? Math.abs(Math.floor(d.skip)) % 1000 : 0, day: typeof d.day === 'string' ? d.day.slice(0, 10) : '' }),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, word = w.v === 'word', body = mk('div', 'nw-wbody');
    put(card, body);
    if (d.day !== String(today())) Object.assign(d, { skip: 0, day: String(today()) });
    void load(w.v).then((L) => {
      const [a, b, c] = L[(today() * 37 + d.skip) % L.length].split('|');
      const more = btn('w-link nw-more2', 'Show another', () => {
        d.skip++;
        if (!ctx.demo) ctx.save(w);
        ctx.redraw(w, '.nw-more2');
      });
      card.setAttribute('aria-label', word ? `Word of the day: ${a}, ${b}. ${c}` : `Quote of the day: ${a} ${b}`);
      if (word) {
        if (z === 'p') return put(body, col('nw-grow nw-tight', row('nw-tight', mk('b', 'nw-word', a), mk('i', 'nw-s', b)), s(c, 'nw-el')));
        return put(body, kick('Word of the day'), mk('div', 'nw-word' + (z === 's' ? '' : ' lg'), a), mk('i', 'nw-s', b), mk('p', z === 's' ? 'nw-clamp3' : '', c), grow(), z !== 's' && more);
      }
      if (z === 'p') return put(body, mk('p', 'nw-q sm nw-clamp2', a), mk('small', 'nw-who', b));
      const q = mk('blockquote', 'nw-q' + (z === 'l' ? ' lg' : z === 's' ? ' sm' : '') + (a.length > 90 && z !== 'l' ? ' long' : ''), a);
      put(body, z === 'l' && kick('Quote of the day'), q, grow(), row('', mk('small', 'nw-who', '— ' + b), grow(), z !== 's' && more));
    });
  },
};
export default face;
