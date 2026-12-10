import { describe, expect, it } from 'vitest';
// 0.23.0: data checks for Timetable, Colors, to-do lists and focus time.
document.body.innerHTML = '<div id="stage"><div id="widgets"></div></div>';
await import('../../src/widgets/widgets');
const face = async (t: string) => (await import(`../../src/widgets/w/w-${t}.ts`)).default as import('../../src/widgets/kit').Face;
const [timetable, colors, todo, timer] = await Promise.all(['timetable', 'colors', 'todo', 'timer'].map(face));
const { toHex, fmt } = await import('../../src/widgets/w/w-colors');

describe('0.23.0 widget data', () => {
  it('timetable keeps good rows in time order and drops unsafe join links', () => {
    const d = timetable.clean({ items: [
      { d: 2, s: 600, e: 660, t: 'B', u: 'javascript:alert(1)' }, { d: 1, s: 540, e: 600, t: 'A', u: 'https://meet.example.com/a' },
      { d: 7, s: 0, e: 60, t: 'bad day' }, { d: 1, s: 600, e: 590, t: 'ends first' }, { d: 1, s: 0, e: 60, t: '' }, null,
    ] }).items as { t: string; u: string }[];
    expect(d.map((i) => i.t)).toEqual(['A', 'B']);
    expect(d.map((i) => i.u)).toEqual(['https://meet.example.com/a', '']);
    expect((timetable.clean({ items: Array.from({ length: 60 }, () => ({ d: 1, s: 60, e: 120, t: 'x' })) }).items as unknown[]).length).toBe(40);
  });
  it('colors read hex, short hex and rgb, and copy in three ways', () => {
    expect(toHex('#ABC')).toBe('#aabbcc');
    expect(toHex('5b8def')).toBe('#5b8def');
    expect(toHex('rgb(91, 141, 239)')).toBe('#5b8def');
    expect(toHex('rgb(300, 0, 0)')).toBeNull();
    expect(toHex('blue')).toBeNull();
    expect(fmt('#5b8def', 'rgb')).toBe('rgb(91, 141, 239)');
    expect(fmt('#ff0000', 'hsl')).toBe('hsl(0, 100%, 50%)');
    expect(colors.clean({ list: ['#aaaaaa', '#aaaaaa', 'red', ...Array.from({ length: 20 }, (_, i) => '#0000' + String(i).padStart(2, '0'))] }).list).toHaveLength(12);
  });
  it('to-do reads old cards as one list, and keeps 10 tasks a list and valid due dates', () => {
    expect(todo.clean({ items: [{ t: 'a', done: false }] })).toEqual({ items: [{ t: 'a', done: false }], lists: ['To-do'], cur: 0 });
    const d = todo.clean({ lists: ['A', 'B'], cur: 1, items: [
      ...Array.from({ length: 12 }, (_, i) => ({ t: 'b' + i, l: 1, due: '2026-12-31' })), { t: 'x', l: 5, due: 'soon' },
    ] });
    const items = d.items as { l?: number; due?: string }[];
    expect(items.filter((i) => i.l === 1)).toHaveLength(10);
    expect(items.find((i) => !i.l)).toEqual({ t: 'x', done: false });
    expect(d.cur).toBe(1);
  });
  it('focus time keeps two weeks of whole minutes', () => {
    const today = new Date(), key = (n: number) => {
      const d = new Date(today);
      d.setDate(d.getDate() - n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const log = timer.clean({ log: { [key(0)]: 25.4, [key(13)]: 50, [key(20)]: 75, nope: 5, [key(1)]: -3 } }).log;
    expect(log).toEqual({ [key(0)]: 25, [key(13)]: 50 });
  });
});
