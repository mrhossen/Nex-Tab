// Birthdays and events: birthdays, anniversaries and one-off dates you add yourself. The Calendar shows them too.
import { btn, check, col, dfmt, field, grow, isDay, kick, mk, onEnter, put, row, s, type Face } from '../kit';
import { evs, KIND, MAX_EV, more, saveEv, takeEv, upcoming, whenIn, type Ev, type Next } from './ev';

const GLYPH = { b: '<path d="M2 6.5h10V12H2zM1.5 4.5h11v2h-11zM7 4.5V12M7 4.5C6 2 3 2.4 4 4.5M7 4.5c1-2.5 4-2.1 3 0"/>', a: '<path d="M7 12S2 8.8 2 5.5A2.6 2.6 0 0 1 7 4.4a2.6 2.6 0 0 1 5 1.1C12 8.8 7 12 7 12z"/>', e: '<path d="m7 1.8 1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 10l-3.2 1.7.6-3.6L1.8 5.6l3.6-.5z"/>' };
const X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>';
const glyph = (k: Ev['k'], size = 14) => {
  const sp = mk('span', 'nw-gl');
  sp.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${GLYPH[k]}</svg>`;
  return sp;
};
const date = (x: Next) => dfmt(x.at, { weekday: 'short', day: 'numeric', month: 'short' });
const evRow = (x: Next, chip: boolean, bare = false) =>
  mk('div', 'nw-ev', chip ? mk('span', 'nw-chip', mk('b', '', String(x.at.getDate())), dfmt(x.at, { month: 'short' })) : !bare && glyph(x.ev.k),
    mk('span', 'nw-ev-n', mk('span', 'nw-el', x.ev.n), chip && mk('small', 'nw-el', more(x))), mk('span', 'nw-ev-d', x.in < 2 ? whenIn(x.in) : `${x.in} d`));

const face: Face = {
  clean: () => ({}),
  take: takeEv,
  tick: 'min',
  draw(card, w, ctx) {
    const E = upcoming(), n0 = E[0], z = card.dataset.z;
    if (!n0) {
      if (z === 'c') return put(card, btn('nw-c2 nw-acc', 'Add', () => ctx.edit(w), 'Add a birthday or event'));
      return put(card, kick('Birthdays and events'), z !== 'p' && s('Birthdays, anniversaries and dates to remember.'), z !== 'p' && grow(), btn('w-btn2', 'Add one', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus()));
    }
    const detail = `${date(n0)} · ${more(n0)}`, lead = () => row('nw-tight nw-acc', glyph(n0.ev.k), kick(whenIn(n0.in)));
    if (z === 'c') return n0.in ? put(card, mk('div', 'nw-c1 big', String(n0.in)), mk('div', 'nw-c2', n0.in === 1 ? 'day' : 'days')) : put(card, glyph(n0.ev.k, 22), mk('div', 'nw-c2', 'Today'));
    if (z === 'p') return put(card, mk('span', 'nw-badge', glyph(n0.ev.k, 18)), col('nw-grow nw-tight', mk('div', 'nw-t nw-el', n0.ev.n), s(detail, 'nw-el')),
      mk('div', 'nw-pnum', mk('b', '', n0.in > 1 ? String(n0.in) : whenIn(n0.in)), n0.in > 1 && ' days'));
    if (w.v === 'next') {
      if (z === 's') return put(card, lead(), mk('div', 'nw-t lg nw-clamp3', n0.ev.n), grow(), s(detail, 'nw-clamp2'));
      if (z === 'm') return put(card, row('nw-fill nw-gap', col('nw-ctr nw-hero', mk('div', 'nw-big xl', String(n0.in)), s(n0.in === 1 ? 'day' : 'days')),
        col('nw-grow', row('nw-tight nw-acc', glyph(n0.ev.k), kick(KIND[n0.ev.k])), mk('div', 'nw-t lg nw-el', n0.ev.n), s(detail, 'nw-el'), E[1] && mk('div', 'nw-rule'), E[1] && s(`Then ${E[1].ev.n}, ${whenIn(E[1].in).toLowerCase()}`, 'nw-el'))));
      return put(card, mk('div', 'nw-herobox', lead(), mk('div', 'nw-t xl', n0.ev.n), s(detail)), E.length > 1 && kick('Later'), ...E.slice(1, 5).map((x) => evRow(x, true)));
    }
    if (z === 's') return put(card, kick('Coming up'), col('nw-grow', ...E.slice(0, 4).map((x) => evRow(x, false, true))));
    if (z === 'm') return put(card, ...E.slice(0, 3).map((x) => evRow(x, true)));
    put(card, kick('Coming up'), ...E.slice(0, 6).map((x) => evRow(x, true)));
  },
  edit(box, w, ctx) {
    const again = () => {
      ctx.all().filter((o) => o.type === 'events' || o.type === 'cal').forEach((o) => ctx.redraw(o));
      ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus();
    };
    const list = mk('ul', 'w-list');
    upcoming().concat(evs.filter((e) => !upcoming().some((x) => x.ev === e)).map((ev) => ({ ev, in: -1, at: new Date(ev.d), years: 0 }))).forEach((x) => {
      const del = btn('w-x', '', () => {
        saveEv(evs.filter((e) => e !== x.ev));
        again();
      }, `Delete ${x.ev.n}`);
      del.innerHTML = X;
      list.append(mk('li', 'w-item', glyph(x.ev.k), mk('span', 'nw-grow nw-el', x.ev.n), s(x.in < 0 ? 'Passed' : date(x)), del));
    });
    put(box, evs.length > 0 && list);
    if (evs.length >= MAX_EV) return put(box, s(`${MAX_EV} is the limit.`));
    const name = field({ maxLength: 40, placeholder: "Name, such as Maya's birthday" }, 'Name');
    const kind = mk('select', 'w-field');
    kind.setAttribute('aria-label', 'Kind');
    for (const [k, t] of Object.entries(KIND)) kind.append(Object.assign(mk('option', '', t), { value: k }));
    const day = field({ type: 'date' }, 'Date');
    const yr = check(true, () => {}, 'Count the years');
    const err = mk('p', 'nw-s');
    const add = () => {
      if (!name.value.trim()) return name.focus();
      if (!isDay(day.value)) return (err.textContent = 'Pick a date.'), day.focus();
      saveEv([...evs, { n: name.value.trim(), k: kind.value as Ev['k'], d: day.value, yr: kind.value !== 'e' && yr.checked }]);
      again();
    };
    onEnter(name, add);
    onEnter(day, add);
    const yrRow = mk('label', 'nw-task', yr, mk('span', '', 'Count the years (age, years together)'));
    kind.addEventListener('change', () => (yrRow.hidden = kind.value === 'e'));
    put(box, name, row('nw-tight', kind, day), yrRow, row('', btn('w-btn2 primary', 'Add', add), err));
  },
};
export default face;
