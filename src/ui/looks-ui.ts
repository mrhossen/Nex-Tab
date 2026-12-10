// Ready-made looks at the top of Background: one press, and Undo. Loaded when that screen first opens.
import { $, app, node, setSettings } from '../app';
import { LOOKS, lookOf } from '../core/looks';
import { stable } from '../core/store';

const LOOK_NOTE = $('looksNote').textContent;
$('looks').append(...LOOKS.map(({ id, name, look, sw }) => {
  const b = node('button', { type: 'button', className: 'look', id: 'look-' + id }, [node('span', { className: 'look-sw' }), name]);
  (b.firstChild as HTMLElement).style.background = `linear-gradient(135deg, ${sw[0]}, ${sw[1]})`;
  b.addEventListener('click', () => {
    const was = lookOf(app.s);
    setSettings(look);
    const undo = node('button', { type: 'button', className: 'linkish', textContent: 'Undo' });
    undo.addEventListener('click', () => {
      setSettings(was);
      $('looksNote').textContent = LOOK_NOTE;
    });
    $('looksNote').replaceChildren(`${name} is on. `, undo);
  });
  return b;
}));

/** Shows the look the page matches now as pressed. */
function mark(): void {
  const now = stable(lookOf(app.s));
  for (const l of LOOKS) $('look-' + l.id).setAttribute('aria-pressed', String(stable(l.look) === now));
}
mark();
app.listeners.add(mark);
