// Clock: the time and the date, digital, analog or flip. It redraws once a minute, only while the tab is in view.
import { ampm, bar, big, col, dayOfYear, dfmt, dial, fmtT, grow, kick, mk, pad2, pc, progress, put, row, s, weekNo, weekStrip, type Face } from '../kit';
import { evDays, takeEv } from './ev';

const face: Face = {
  clean: () => ({}),
  take: takeEv,
  tick: 'min',
  draw(card, w) {
    const now = new Date(), hh = now.getHours(), mm = now.getMinutes(), time = fmtT(hh, mm), ap = ampm(hh), z = card.dataset.z, v = w.v;
    const wd = dfmt(now, { weekday: 'long' }), date = dfmt(now, { day: 'numeric', month: 'long' }), wk = `Week ${weekNo(now)} · day ${dayOfYear(now)}`;
    const flip = () => mk('div', 'nw-flip', mk('span', '', time.split(':')[0].padStart(2, '0')), mk('span', '', pad2(mm)));
    const digits = (cls: string) => big(time, cls);
    const head = kick(wd + (ap ? ' · ' + ap : ''));
    card.setAttribute('aria-label', `${time} ${ap}, ${wd} ${date}`);
    if (z === 'c') return v === 'analog' ? put(card, dial(hh, mm, 62)) : put(card, mk('div', 'nw-c1', time), mk('div', 'nw-c2', ap || dfmt(now, { weekday: 'short' })));
    if (z === 'p') return put(card, v === 'analog' && dial(hh, mm, 46), v === 'flip' ? flip() : mk('div', 'nw-ptime', time, ap && mk('small', '', ap)), col('nw-grow nw-tight', mk('div', 'nw-t nw-el', wd), s(date, 'nw-el')));
    if (z === 's') {
      if (v === 'analog') return card.classList.add('nw-center'), put(card, dial(hh, mm, 104), s(dfmt(now, { weekday: 'short', day: 'numeric', month: 'short' })));
      return put(card, head, v === 'flip' ? flip() : digits(''), grow(), s(date));
    }
    if (z === 'm') {
      const day = progress().rows[0][1];
      if (v === 'digital') return put(card, row('nw-fill', col('nw-grow', head, digits('xl'), s(date)), col('nw-side', s(wk), bar(day), s(`${pc(day)} of today`))));
      return put(card, row('nw-fill nw-gap', v === 'analog' ? dial(hh, mm, 124) : flip(), col('nw-grow', kick(wd), v === 'analog' && big(time, 'md', ap && mk('small', '', ap)), mk('div', 'nw-t', date), s(wk))));
    }
    if (v === 'analog') return card.classList.add('nw-center'), put(card, dial(hh, mm, 222, { nums: true }), row('', mk('div', 'nw-t', wd), s(date)));
    put(card, head, v === 'flip' ? flip() : digits('xxl'), mk('div', 'nw-t lg', date), s(wk), grow(), weekStrip(evDays()));
  },
};
export default face;
