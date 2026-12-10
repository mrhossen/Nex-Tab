// The widget gallery: pick a widget, then see every shape it comes in, with its designs, styles and colors, over
// the page's own background. Add puts that shape on the page. Loaded only when the gallery opens.
import './gallery.css';
import { stage } from '../app';
import { btn, dayKey, mk, plusDays, type Ctx, type Widget } from './kit';
import { SIZES, WTYPES, ROOM, type Shape, type WType } from './types';
import { addWidget, cannotAdd, FACES, faces, HUES, loadPics, ownPic, PATS, picSrc, hasOwnPic, PICS, preview, roomUsed, seg, STYLES, swatches } from './widgets';

const DESC: Record<WType, string> = {
  clock: 'The time and the date. It wakes once a minute, and only while the tab is in view.',
  cal: 'Today, this week or the month. Days with a birthday, an event or a countdown get a dot. No account and no network.',
  pad: 'A quiet note on a card that matches the page. It saves as you type.',
  note: 'A note that starts Tinted in amber, with tape or a folded corner if you like.',
  todo: 'Tasks you tick off, as a list, a ring or a count. Up to four lists, and a due date on any task.',
  timetable: 'Your classes or meetings for each day of the week. Shows what is on now and next, with a Join button for a meeting link.',
  colors: 'The colors you use. Press one to copy it as HEX, RGB or HSL, or pick a new one from anywhere on the screen.',
  focus: 'One line for the day. It clears itself tomorrow.',
  countdown: 'Days until, or since, a date you pick.',
  timer: '25 minutes of work, then a 5 minute break, and a long break after round 4. The tab title shows the time left, and a soft chime plays at the end. It adds up your focus time each day, and Focus screen shows it alone over the whole screen.',
  weather: 'Now, the next hours or the week, for the city you type. The only widget besides Exchange rate that goes online: Open-Meteo, at most every 30 minutes.',
  sky: 'The moon\'s phase, sunrise and sunset, worked out on your computer from the date and your place.',
  prayer: 'The five prayer times and the next one, worked out on your computer. Karachi method and Hanafi Asr by default; both can be changed.',
  fx: 'Exchange rates for the currencies you pick, checked at most every hour. Mid-market by default, with links to Wise, Google and Xe.',
  calc: 'Type a sum and the answer shows as you type. Units and percentages too: 5 kg in lb, 18% of 240.',
  water: 'Glasses of water toward a daily goal, or a countdown to your next break. On the page only, no notifications.',
  quote: 'A short quote or a word with its meaning, new each day. They ship with Nex Tab, so it works offline.',
  read: 'Links you want to read later. Paste one on the card to add it, and tick it off once read.',
  closed: 'Your recently closed tabs and windows. Click one to bring it back. Chrome asks for your OK when you add it.',
  top: 'The sites you visit most, from Chrome. Hide any you like. Chrome asks for your OK when you add it.',
  habits: 'A dot a day for each habit. Click a dot to mark it.',
  lines: 'Lines you write yourself. A different one shows each day.',
  year: 'How much of the year has passed. The bigger sizes add the day, the week and the month.',
  links: 'The links you open for each project, as a list or as icons.',
  events: 'Birthdays, anniversaries and one-off dates you add yourself. The calendar shows them too.',
  world: 'The time in up to six cities, with your own local time first. Slide the time to see what it will be there later. Time zones come from the browser, so nothing is downloaded.',
};
const NEW = new Set(['timetable', 'colors']);
/** Example content, so each card shows what it looks like. It is never saved. */
const DEMO: Partial<Record<WType, () => Record<string, unknown>>> = {
  pad: () => ({ text: 'Ideas\n\nA calm page with only what I use.\nClock top right, to-do under it.' }),
  note: () => ({ text: 'Call the bank before 4.\n\nMilk, eggs, coffee.' }),
  timetable: () => {
    const now = new Date(), h = now.getHours(), dd = now.getDay(), it = (d: number, s: number, e: number, t: string, r = '', u = '') => ({ d, s, e, t, r, u });
    return { items: [it(dd, h * 60 - 30, h * 60 + 30, 'Design review', 'Room 2', 'https://meet.example.com/review'), it(dd, h * 60 + 60, h * 60 + 120, 'Maths', 'B-104'), it(dd, h * 60 + 150, h * 60 + 210, 'Physics lab'),
      it((dd + 1) % 7, 540, 600, 'Team stand-up', '', 'https://meet.example.com/standup'), it((dd + 1) % 7, 660, 750, 'English'), it((dd + 2) % 7, 600, 690, 'Chemistry', 'C-12'), it((dd + 3) % 7, 840, 900, 'Client call'), it((dd + 4) % 7, 570, 630, 'Gym')].filter((x) => x.s >= 0 && x.e <= 1440) };
  },
  colors: () => ({ list: ['#5b8def', '#e4572e', '#29335c', '#f3a712', '#a8c686', '#669bbc', '#ff8fab', '#2ec4b6', '#1b1b1e'] }),
  todo: () => ({ lists: ['Personal', 'Work'], items: [{ t: 'Review the plan', done: true }, { t: 'Pick sizes for the page', done: false }, { t: 'Reply to Sam', done: false, due: dayKey() }, { t: 'Book the dentist', done: true }, { t: 'Back up photos', done: false, due: dayKey(plusDays(2)) }, { t: 'Send the invoice', done: false, l: 1, due: dayKey(plusDays(-1)) }] }),
  focus: () => ({ text: 'Finish the dock', day: dayKey(), done: false }),
  countdown: () => ({ title: 'Launch', date: dayKey(plusDays(23)), from: dayKey(plusDays(-37)) }),
  habits: () => ({ list: ['Read', 'Walk', 'Water', 'Sleep early'].map((name, i) => ({ name, days: Array.from({ length: 35 }, (_, j) => j).filter((j) => (j * 7 + i * 3 + 1) % (i + 3)).map((j) => dayKey(plusDays(-j))) })) }),
  lines: () => ({ text: 'Make it work, then make it small.\nOne thing at a time.' }),
  timer: () => ({ mode: 'work', endsAt: null, left: 18 * 60e3 + 24e3, msg: '', round: 2, log: Object.fromEntries([50, 75, 25, 100, 0, 50, 75].map((m, i) => [dayKey(plusDays(i - 6)), m])) }),
  weather: () => ({ city: { n: 'Lisbon', lat: 38.72, lon: -9.14 } }),
  sky: () => ({ place: { n: 'Dhaka', lat: 23.7, lon: 90.4, tz: 'Asia/Dhaka' }, v: 'both' }),
  prayer: () => ({ place: { n: 'Dhaka', lat: 23.7, lon: 90.4, tz: 'Asia/Dhaka' } }),
  fx: () => ({ pairs: [['USD', 'BDT'], ['EUR', 'USD'], ['GBP', 'BDT'], ['USD', 'INR']], amt: 100 }),
  calc: () => ({ hist: [{ q: '18% of 240', a: '43.2' }, { q: '5 kg in lb', a: '11.0231 lb' }, { q: '72 f in c', a: '22.2222 °C' }] }),
  water: () => ({ goal: 8, n: 5, day: dayKey(), every: 45, next: Date.now() + 17 * 6e4 }),
  read: () => ({ items: [['https://web.dev/articles/vitals', 'Web Vitals'], ['https://www.smashingmagazine.com/2026/11/calm-interfaces/', ''], ['https://developer.chrome.com/docs/extensions/develop', 'Extensions: develop'], ['https://en.wikipedia.org/wiki/Pomodoro_Technique', 'Pomodoro Technique'], ['https://example.com/long-read', '']].map(([u, n], i) => ({ u, n, at: Date.now() - i * 864e5, r: i === 3 ? Date.now() : 0 })) }),
};
const SHORT = { c: 'Circle', p: 'Pill', s: 'Small', m: 'Medium', l: 'Large', x: 'Extra large' };

const g = { type: 'clock' as WType, sel: {} as Partial<Record<WType, Partial<Widget>>>, data: {} as Partial<Record<WType, Record<string, unknown>>> };
const el = mk('div', 'gal');
el.id = 'gal';
el.hidden = true;
const list = mk('div', 'gal-list'), view = mk('div', 'gal-view'), opts = mk('div', 'gal-opts'), say = mk('p', 'gal-say'), room = mk('p', 'note');
const name = mk('h3'), desc = mk('p', 'note');
list.setAttribute('role', 'tablist');
list.setAttribute('aria-label', 'Widgets');
say.setAttribute('aria-live', 'polite');
const done = btn('w-btn2 primary', 'Done', () => close());
el.append(
  mk('div', 'gal-nav surface', mk('div', 'gal-head', mk('h2', '', 'Widgets'), mk('p', 'note', 'Pick one to see every shape it comes in.')), list, mk('div', 'gal-foot', room, done)),
  mk('div', 'gal-main', mk('div', 'gal-ctl surface', mk('div', 'gal-about', name, desc), opts), say, view),
);
stage.append(el);
const sel = () => (g.sel[g.type] ??= { v: WTYPES[g.type].v[0][0], k: g.type === 'note' ? 'tint' : 'card', c: g.type === 'note' ? 3 : 0, b: 'moon', p: 'waves' });
const dataOf = (t: WType) => (g.data[t] ??= FACES[t]?.clean(DEMO[t]?.() ?? {}) ?? {});

function nav(): void {
  list.replaceChildren(...(Object.keys(WTYPES) as WType[]).map((t) => {
    const b = btn('gal-item', '', () => pick(t));
    b.append(mk('span', 'nw-el', WTYPES[t].name), NEW.has(t) ? mk('small', '', 'New') : '');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(t === g.type));
    b.tabIndex = t === g.type ? 0 : -1;
    return b;
  }));
}
list.addEventListener('keydown', (e) => {
  const step = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key], types = Object.keys(WTYPES) as WType[];
  if (!step) return;
  e.preventDefault();
  e.stopPropagation();
  void pick(types[(types.indexOf(g.type) + step + types.length) % types.length]);
});
async function pick(t: WType): Promise<void> {
  g.type = t;
  say.textContent = '';
  await faces([t]);
  nav();
  ctl();
  draw();
  const cur = list.querySelector<HTMLElement>('[aria-selected="true"]');
  cur?.focus({ preventScroll: true });
  cur?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  view.scrollTop = 0;
}
function ctl(): void {
  const T = WTYPES[g.type], s = sel(), opt = (label: string, c: HTMLElement) => mk('div', 'gal-opt', mk('span', '', label), c);
  name.textContent = T.name;
  desc.textContent = DESC[g.type];
  const kids = [
    opt('Design', seg('gal-v', 'Design', T.v, s.v!, (v) => ((s.v = v), draw()))),
    opt('Style', seg('gal-k', 'Style', STYLES, s.k!, async (k) => {
      if (k === 'photo') await loadPics();
      s.k = k;
      ctl();
      draw();
      el.querySelector<HTMLElement>('#gal-k-' + k)?.focus();
    })),
  ];
  if (s.k === 'photo') {
    const list = [...PICS, ...(hasOwnPic() ? [['own', 'Your photo']] : [])];
    const sw = swatches('Photo', list, s.b!, (b, v) => (b.style.backgroundImage = `url("${picSrc(v)}")`), (b) => ((s.b = b), ctl(), draw()));
    const up = mk('label', 'nw-pick nw-up', '+'), file = Object.assign(mk('input'), { type: 'file', accept: 'image/*' });
    up.title = 'Use a photo from this computer';
    file.setAttribute('aria-label', up.title);
    file.addEventListener('change', () => file.files?.[0] && ownPic(file.files[0], () => ((s.b = 'own'), ctl(), draw())));
    up.append(file);
    sw.append(up);
    kids.push(opt('Photo', sw));
  }
  if (s.k === 'pat') kids.push(opt('Pattern', swatches('Pattern', PATS, s.p!, (b, v) => (b.dataset.p = v), (p) => ((s.p = p), ctl(), draw()))));
  const colors = swatches('Color', [['0', 'Automatic: the page accent color'], ...HUES.map((_, i) => [String(i + 1), `Color ${i + 1}`])], String(s.c), (b, v) => {
    b.className = 'nw-cdot' + (v === '0' ? ' auto' : '');
    if (v === '0') b.textContent = 'A';
    else b.style.setProperty('--dh', String(HUES[+v - 1]));
  }, (c) => ((s.c = +c), ctl(), draw()));
  colors.className = 'nw-colors';
  kids.push(opt('Color', colors));
  opts.replaceChildren(...kids);
}
/** Cards in the gallery are examples: ticking a box changes the example, and nothing is saved. */
const gctx: Ctx = { save: () => {}, redraw: () => draw(), edit: () => null, close: () => {}, card: () => null, all: () => [], toast: () => {}, demo: true };
function draw(): void {
  const T = WTYPES[g.type], s = sel();
  view.replaceChildren(...([...T.z] as Shape[]).map((z) => {
    const [label, cw, ch] = SIZES[z], why = cannotAdd(g.type, z);
    const add = btn('w-btn2', 'Add', () => void addWidget(g.type, z, { v: s.v, k: s.k, c: s.c, b: s.b, p: s.p }).then(() => {
      draw();
      say.textContent = `Added the ${label.toLowerCase()} ${T.name}. Choose Done to see it on the page, then drag it where you want it.`;
    }), why || `Add the ${label.toLowerCase()} ${T.name} to the page`);
    add.disabled = !!why;
    add.title = why || add.getAttribute('aria-label')!;
    const w = { id: 'g' + z, type: g.type, z, a: 'tr', gx: 0, gy: 0, ...s, d: dataOf(g.type) } as Widget;
    const card = preview(w, gctx);
    card.dataset.z = z;
    return mk('figure', 'gal-fig', card, mk('figcaption', 'gal-cap', mk('span', '', mk('b', '', SHORT[z]), ` ${cw} × ${ch}`), add));
  }));
  room.textContent = `On the page: ${+roomUsed().toFixed(2)} of ${ROOM} small squares used. A Circle takes a quarter, a Pill half, Medium 2, Large 4 and Extra large 8.`;
}
function close(): void {
  delete stage.dataset.gal;
  el.hidden = true;
  view.replaceChildren();
  document.removeEventListener('keydown', esc, true);
  document.getElementById('gear')?.focus();
}
function esc(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.stopPropagation();
  close();
}
export async function open(type?: WType): Promise<void> {
  if (type && type in WTYPES) g.type = type;
  stage.dataset.gal = '';
  el.hidden = false;
  document.addEventListener('keydown', esc, true);
  await pick(g.type);
  done.focus({ preventScroll: true });
}
