// Note: a quiet note on a card that matches the page, plain, lined or in a fixed-width font. It saves as you type.
import note from './w-note';
import type { Face } from '../kit';

const face: Face = {
  clean: note.clean,
  draw(card, w, ctx) {
    note.draw(card, w, ctx);
    card.querySelector('textarea')!.setAttribute('aria-label', 'Note');
  },
};
export default face;
