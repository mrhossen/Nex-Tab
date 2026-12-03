// Multi-city clock: the time in up to six cities, with your own local time first if you want it. Slide the time
// to see what it will be there later. Time zones come from the browser, so nothing is downloaded.
import './w-world.css';
import { ampm, btn, check, clamp, col, dial, field, fmtT, kick, mk, onEnter, put, row, s, str, type Face, type Widget } from '../kit';

type City = [string, string];
type D = { cities: City[]; here: boolean };
const MAX = 6;
const zones = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone');
  } catch {
    return [];
  }
})();
const validZone = (tz: unknown): tz is string => {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
const cityOf = (tz: string) => (tz.includes('/') ? tz.split('/').pop()!.replace(/_/g, ' ') : tz);
const HERE_TZ = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
})();
/** The time in another zone. off is minutes ahead of here, dd the day difference. */
function zoneNow(tz: string, now: Date) {
  const here = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  try {
    const p: Record<string, number> = {};
    for (const x of new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now)) p[x.type] = Number(x.value);
    return {
      h: p.hour, m: p.minute, off: Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - here) / 6e4),
      dd: Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5),
    };
  } catch {
    return { h: now.getHours(), m: now.getMinutes(), off: 0, dd: 0 };
  }
}
/** Minutes every Multi-city clock is slid ahead or back from now, in 15 minute steps. Never saved. */
let shift = 0;
const PIN = '<svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path fill="currentColor" d="M9.3.7 5.6 9.4 4.6 5.4.6 4.4z"/></svg>';
const shiftText = (n: number) => {
  if (!n) return 'Now';
  const a = Math.abs(n), h = Math.floor(a / 60), m = a % 60;
  return `${n > 0 ? '+' : '−'}${h ? h + ' h' : ''}${h && m ? ' ' : ''}${m ? m + ' min' : ''}`;
};

function body(z: string, v: string, d: D): HTMLElement {
  const b = mk('div', 'nw-wbody'), at = new Date(shift ? Math.round(Date.now() / 9e5) * 9e5 + shift * 6e4 : Date.now());
  const list: [string, string, boolean][] = [...(d.here ? [[cityOf(HERE_TZ) || 'Local time', HERE_TZ, true] as [string, string, boolean]] : []), ...d.cities.filter(([, tz]) => !d.here || tz !== HERE_TZ).map(([n, tz]) => [n, tz, false] as [string, string, boolean])];
  const C = list.map(([name, tz, me]) => {
    const t = me ? { h: at.getHours(), m: at.getMinutes(), off: 0, dd: 0 } : zoneNow(tz, at);
    return { name, here: me, ...t, time: fmtT(t.h, t.m), ap: ampm(t.h), night: t.h < 6 || t.h >= 18 };
  });
  type C = (typeof C)[number];
  const cn = (c: C) => {
    if (!c.here) return c.name;
    const sp = mk('span', 'nw-here', c.name);
    sp.insertAdjacentHTML('afterbegin', PIN);
    sp.title = 'Your local time';
    return sp;
  };
  const offL = (c: C) => (c.here ? 'Local' : c.off ? `${c.off > 0 ? '+' : '−'}${+(Math.abs(c.off) / 60).toFixed(1)} h` : 'Same time');
  const dayOff = (c: C) => (c.here ? 'Your local time' : c.off ? `${c.dd > 0 ? 'Tomorrow' : c.dd < 0 ? 'Yesterday' : 'Today'} · ${offL(c)}` : 'Same time');
  const tm = (c: C, cls = '') => mk('div', 'nw-wt' + cls, c.time, c.ap && mk('small', '', c.ap));
  const sun = (c: C) => mk('span', 'nw-dn' + (c.night ? ' night' : ''));
  const nm = (c: C, cls: string) => mk('div', cls, cn(c));
  if (!C.length) return put(b, s('Add a city on the edit page.')), b;
  if (z === 'p') return put(b, ...C.slice(0, 3).map((c) => col('nw-grow nw-tight', nm(c, 'nw-s nw-el'), tm(c)))), b;
  const L = C.slice(0, ({ s: 2, m: 4 } as Record<string, number>)[z] ?? 6);
  if (v === 'bars') {
    // One bar per city on your own clock, from midnight to midnight. The band is 9 to 5 there; the line is now.
    const nowAt = (at.getHours() * 60 + at.getMinutes()) / 1440, box = mk('div', 'nw-tl nw-grow' + (z === 's' ? ' st' : ''));
    (z === 'm' ? L.slice(0, 3) : L).forEach((c) => {
      const track = mk('div', 'nw-tl-bar'), from = ((((9 * 60 - c.off) % 1440) + 1440) % 1440) / 1440, to = from + 8 / 24;
      for (const [a, e] of [[from, Math.min(to, 1)], ...(to > 1 ? [[0, to - 1]] : [])]) {
        const seg = mk('span');
        seg.style.left = (a * 100).toFixed(2) + '%';
        seg.style.width = ((e - a) * 100).toFixed(2) + '%';
        track.append(seg);
      }
      const mark = mk('i');
      mark.style.left = (nowAt * 100).toFixed(2) + '%';
      track.append(mark);
      box.append(mk('div', 'nw-tl-row', nm(c, 'nw-s nw-el nw-tl-n'), track, tm(c, ' sm')));
    });
    if (z !== 's') box.append(mk('div', 'nw-tl-row', mk('div', 'nw-tl-n'), mk('div', 'nw-tl-ax', ...['0', '6', '12', '18', '24'].map((x) => mk('span', '', x))), mk('div', 'nw-wt sm')));
    return put(b, z !== 's' && kick('Their 9 to 5, on your clock'), box), b;
  }
  if (v === 'dials') {
    const size = ({ s: 54, m: 60, l: 78 } as Record<string, number>)[z] ?? 92;
    return put(b, mk('div', (z === 'l' ? 'nw-grid3' : 'nw-row nw-even') + ' nw-fill', ...L.map((c) => col('nw-ctr nw-tight nw-cell', dial(c.h, c.m, size, { night: c.night }), nm(c, (z === 'x' ? 'nw-t' : 'nw-s') + ' nw-el nw-full'), z !== 's' && tm(c, ' sm'), z === 'x' && s(dayOff(c)))))), b;
  }
  if (z === 's') return put(b, ...L.map((c) => col('nw-grow nw-tight', row('nw-tight', nm(c, 'nw-s nw-el nw-grow'), s(offL(c))), tm(c, ' lg')))), b;
  if (z === 'm') return put(b, mk('div', 'nw-two nw-fill nw-mid', ...L.map((c) => col('nw-tight', row('nw-tight', sun(c), nm(c, 'nw-s nw-el nw-grow'), s(offL(c))), tm(c, ' lg'))))), b;
  if (z === 'l') return put(b, ...L.map((c) => row('nw-grow', sun(c), col('nw-grow nw-tight', nm(c, 'nw-t nw-el'), s(dayOff(c))), tm(c, ' lg')))), b;
  return put(b, mk('div', 'nw-grid3 nw-fill nw-start', ...L.map((c) => col('nw-tight', row('nw-tight', sun(c), nm(c, 'nw-s nw-el')), tm(c, ' xl'), s(dayOff(c)))))), b;
}
const cards = new Set<HTMLElement>();
function paintAll(): void {
  for (const c of cards) {
    if (!c.isConnected) {
      cards.delete(c);
      continue;
    }
    (c as HTMLElement & { _paint?: () => void })._paint?.();
  }
}

const face: Face = {
  clean: (d) => ({
    cities: (Array.isArray(d.cities) ? d.cities : [['London', 'Europe/London'], ['New York', 'America/New_York'], ['Tokyo', 'Asia/Tokyo']])
      .filter((c): c is City => Array.isArray(c) && validZone(c[1])).slice(0, MAX).map(([n, tz]) => [str(n, 24) || cityOf(tz), tz]),
    here: d.here !== false,
  }),
  tick: 'min',
  draw(card, w: Widget) {
    const d = w.d as D, z = card.dataset.z!;
    let box = body(z, w.v, d);
    card.append(box);
    if (z !== 'p') {
      const r = Object.assign(mk('input', 'nw-range'), { type: 'range', min: '-720', max: '720', step: '15', value: String(shift) });
      r.setAttribute('aria-label', 'Slide the time, up to 12 hours either way');
      r.addEventListener('input', () => {
        shift = clamp(Math.round(Number(r.value) / 15) * 15, -720, 720);
        paintAll();
      });
      const now = btn('w-link', 'Now', () => {
        shift = 0;
        paintAll();
        r.focus();
      });
      now.title = 'Back to the time now';
      card.append(mk('div', 'nw-slide', z !== 's' && mk('span', 'nw-s nw-shift'), r, now));
    }
    const paint = () => {
      const nb = body(z, w.v, d);
      box.replaceWith(nb);
      box = nb;
      const r = card.querySelector<HTMLInputElement>('.nw-range'), lab = card.querySelector('.nw-shift'), t = shiftText(shift);
      card.toggleAttribute('data-shift', shift !== 0);
      if (r) {
        if (Number(r.value) !== shift) r.value = String(shift);
        r.style.setProperty('--p', ((shift + 720) / 14.4).toFixed(2) + '%');
        r.setAttribute('aria-valuetext', shift ? `${t} from now` : 'Now');
      }
      if (lab) lab.textContent = t;
    };
    (card as HTMLElement & { _paint?: () => void })._paint = paint;
    cards.add(card);
    paint();
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = () => (ctx.redraw(w), ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus());
    const list = mk('ul', 'w-list');
    d.cities.forEach(([n, tz], i) => {
      const x = btn('w-x', '×', () => {
        d.cities.splice(i, 1);
        ctx.save(w);
        again();
      }, `Remove ${n}`);
      list.append(mk('li', 'w-item', mk('span', 'nw-grow nw-el', n), s(tz.replace(/_/g, ' ')), x));
    });
    const here = mk('label', 'nw-task', check(d.here, (on) => {
      d.here = on;
      ctx.save(w);
      ctx.redraw(w);
    }), mk('span', '', 'Show my local time first'));
    put(box, here, d.cities.length > 0 && list);
    if (d.cities.length >= MAX) return put(box, s(`${MAX} cities is the limit.`));
    const dl = mk('datalist');
    dl.id = 'nwZones';
    for (const z of zones) dl.append(Object.assign(mk('option'), { value: z }));
    const tz = field({ placeholder: 'Time zone, such as Asia/Dhaka' }, 'Time zone');
    tz.setAttribute('list', 'nwZones');
    const nm = field({ maxLength: 24, placeholder: 'Name (optional)' }, 'City name');
    const err = mk('p', 'nw-s');
    const add = () => {
      const v = tz.value.trim().replace(/ /g, '_'), hit = zones.find((z) => z.toLowerCase() === v.toLowerCase() || cityOf(z).toLowerCase() === tz.value.trim().toLowerCase()) ?? v;
      if (!validZone(hit)) return (err.textContent = 'Pick a time zone from the list.'), tz.focus();
      d.cities.push([nm.value.trim() || cityOf(hit), hit]);
      ctx.save(w);
      again();
    };
    onEnter(tz, add);
    onEnter(nm, add);
    put(box, tz, dl, nm, row('', btn('w-btn2 primary', 'Add city', add), err));
  },
};
export default face;
