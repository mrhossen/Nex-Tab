// Ready-made looks at the top of Background: one press, and Undo. Also the switch that gives the page on screen its
// own background. Loaded when that screen first opens.
import { $, app, cacheOpen, effOf, node, pageOf, savePages } from '../app';
import { pickBg } from '../core/pages';
import { setSettings } from '../save';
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

/* Only on this page: the page on screen keeps its own background. Turned off, it shares the others' again. */
const own = $<HTMLInputElement>('pgLook');
own.addEventListener('change', () => {
  const p = pageOf(app.s.set);
  if (own.checked) p.look = pickBg(app.s);
  else delete p.look;
  app.s = effOf(p.n);
  savePages();
  cacheOpen();
  app.apply();
});

/** Shows the look the page matches now as pressed. */
function mark(): void {
  own.checked = !!pageOf(app.s.set).look;
  const now = stable(lookOf(app.s));
  for (const l of LOOKS) $('look-' + l.id).setAttribute('aria-pressed', String(stable(l.look) === now));
}
mark();
app.listeners.add(mark);
