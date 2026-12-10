// Page schedule: a page that a new tab opens on by itself, on some days between two times, such as Work on
// weekdays from 9 to 5. Loaded when a page's clock in Settings, Pages is first pressed. The first-paint script
// finds the page from the copy cacheOpen keeps, so the right page shows from the first frame.
import { cacheOpen, node, savePages } from '../app';
import { readAt, type Page } from '../core/pages';

const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']] as const;
const hm = (m: number) => [m / 60, m % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
const mins = (v: string) => {
  const [h, m] = v.split(':').map(Number);
  return h * 60 + m;
};

/** The schedule controls for a page. mark is its clock button in the list, lit while a schedule is on. */
export function editor(p: Page, name: string, mark: HTMLElement): HTMLElement {
  const at = p.at ?? { d: 62, s: 540, e: 1020 };
  let d = at.d;
  const on = node('input', { type: 'checkbox', id: 'pgAtOn', checked: !!p.at });
  const from = node('input', { type: 'time', className: 'mini', value: hm(at.s) });
  const to = node('input', { type: 'time', className: 'mini', value: hm(at.e) });
  from.setAttribute('aria-label', 'Start time');
  to.setAttribute('aria-label', 'End time');
  const say = node('p', { className: 'note' });
  say.setAttribute('aria-live', 'polite');
  const tell = () =>
    (say.textContent = p.at
      ? `A new tab opens on ${name} at these times. You can still change page.`
      : on.checked ? 'Pick at least one day, and two different times.' : `Off. ${name} opens only when you choose it.`);
  const save = () => {
    const v = on.checked ? readAt({ d, s: mins(from.value), e: mins(to.value) }) : null;
    if (v) p.at = v;
    else delete p.at;
    mark.toggleAttribute('data-on', !!v);
    tell();
    savePages();
    cacheOpen();
  };
  on.onchange = from.onchange = to.onchange = save;
  const days = DAYS.map(([i, day]) => {
    const b = node('button', { type: 'button', className: 'pg-day', textContent: day.slice(0, 2) });
    const show = () => b.setAttribute('aria-pressed', String(((d >> i) & 1) === 1));
    b.setAttribute('aria-label', day);
    b.onclick = () => {
      d ^= 1 << i;
      show();
      save();
    };
    show();
    return b;
  });
  tell();
  const sw = node('span', { className: 'switch' }, [on, node('span')]);
  return node('div', { className: 'pg-at-box' }, [
    node('div', { className: 'row' }, [node('label', { className: 'group-label', htmlFor: 'pgAtOn', textContent: `Open ${name} by itself` }), sw]),
    node('div', { className: 'pg-days', role: 'group', ariaLabel: 'Days' }, days),
    node('div', { className: 'row start' }, [from, 'to', to]),
    say,
  ]);
}
