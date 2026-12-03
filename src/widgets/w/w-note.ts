// Sticky note: a note in the Tinted style, amber to start. It saves as you type.
import { mk, str, type Face } from '../kit';

const face: Face = {
  clean: (d) => ({ text: str(d.text, 2000) }),
  draw(card, w, ctx) {
    const d = w.d as { text: string };
    const ta = Object.assign(mk('textarea', 'nw-ta'), { value: d.text, maxLength: 2000, placeholder: 'Write something…' });
    ta.setAttribute('aria-label', 'Sticky note');
    ta.addEventListener('input', () => {
      d.text = ta.value;
      ctx.save(w, true);
    });
    card.append(ta);
  },
};
export default face;
