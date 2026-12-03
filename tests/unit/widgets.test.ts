import { describe, expect, it } from 'vitest';
// The frame finds the page when it loads, so the page comes first.
document.body.innerHTML = '<div id="stage"><div id="widgets"></div></div>';
const { faces, readWidgets } = await import('../../src/widgets/widgets');
const face = async (t: string) => (await import(`../../src/widgets/w/w-${t}.ts`)).default as import('../../src/widgets/kit').Face;
const [countdown, habits, note, timer, todo] = await Promise.all(['countdown', 'habits', 'note', 'timer', 'todo'].map(face));
const linksMod = await import('../../src/widgets/w/w-links');
const { default: links, cleanProject, MAX_PLINKS } = linksMod;

describe('widget data checks', () => {
  it('limits notes and to-do lists', () => {
    expect((note.clean({ text: 'x'.repeat(5000) }).text as string)).toHaveLength(2000);
    const items = Array.from({ length: 15 }, (_, i) => ({ t: 'task ' + i, done: i % 2 === 0 }));
    expect((todo.clean({ items: [...items, { t: '   ' }, null] }).items as unknown[]).length).toBe(10);
  });
  it('drops bad dates and keeps the last 60 habit days', () => {
    expect(countdown.clean({ title: 'Launch', date: '2026-13-45x' }).date).toBe('');
    const days = Array.from({ length: 80 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, '0')}`);
    const h = habits.clean({ list: [{ name: 'Read', days: [...days, 'nope'] }] }).list as { days: string[] }[];
    expect(h[0].days).toHaveLength(60);
  });
  it('keeps a running timer and caps a paused one', () => {
    expect(timer.clean({ mode: 'break', endsAt: 123 })).toMatchObject({ mode: 'break', endsAt: 123, left: null });
    expect(timer.clean({ left: 1e12 }).left).toBe(25 * 60e3);
  });
});

describe('widget frame', () => {
  it('carries widgets from before 0.10 over to the nearest shape, corner and color', async () => {
    await faces(['note', 'todo', 'year']);
    const moved = new Set<string>();
    const [n, t, y] = readWidgets([
      { id: 'n1', type: 'note', fx: 0, fy: 1, w: 240, h: 200, d: { text: 'hi', color: 2 } },
      { id: 't1', type: 'todo', fx: 1, fy: 0, w: 260, h: 250, d: { items: [{ t: 'a' }] } },
      { id: 'y1', type: 'year', fx: 1, fy: 1, w: 240, h: 130, d: {} },
    ], moved);
    expect(n).toMatchObject({ type: 'note', z: 's', k: 'tint', c: 1, a: 'bl', d: { text: 'hi' } });
    expect(t).toMatchObject({ z: 'l', k: 'card', c: 0, a: 'tr' });
    expect(y).toMatchObject({ z: 's', a: 'br' });
    expect([...moved]).toEqual(['n1', 't1', 'y1']);
  });
  it('keeps to the room of 8 small squares, shrinking or leaving out what does not fit', async () => {
    await faces(['links', 'todo', 'year']);
    const list = readWidgets([
      { type: 'links', z: 'x', a: 'tl', gx: 0, gy: 0, d: {} },
      { type: 'todo', z: 'l', a: 'tr', gx: 1, gy: 0, d: {} },
      { type: 'year', z: 'c', a: 'br', gx: 0, gy: 0, d: {} },
    ]);
    expect(list.map((w) => w.z)).toEqual(['x']);
    const two = readWidgets([{ type: 'todo', z: 'l', d: {} }, { type: 'links', z: 'x', d: {} }, { type: 'year', z: 'q', k: 'nope', c: 9, b: 'x', p: 'y', gx: 99 }]);
    expect(two.map((w) => w.z)).toEqual(['l', 'l']);
    expect(readWidgets([{ type: 'year', z: 'q', k: 'nope', c: 9, b: 'x', p: 'y', gx: 99 }])[0]).toMatchObject({ k: 'card', c: 0, b: 'moon', p: 'waves', gx: 40, a: 'tr' });
  });
});

describe('project links', () => {
  it('keeps the card small and checks its project ids', () => {
    const d = links.clean({ order: ['ab1', 'ab1', 'BAD!', 7, 'cd2'], cur: 1, junk: 'x' });
    expect(d).toEqual({ order: ['ab1', 'cd2'], cur: 1 });
    expect(links.clean({ cur: -2 }).cur).toBe(0);
  });
  it('limits projects, links, names and addresses', () => {
    const list = Array.from({ length: 20 }, (_, i) => ({ n: 'n'.repeat(40), u: `https://x${i}.example.com/` + 'a'.repeat(3000) }));
    const p = cleanProject({ name: '  ' + 'P'.repeat(40), hue: 99, links: [...list, { u: 'javascript:alert(1)' }, { u: 'ftp://x' }, null] })!;
    expect(p.name).toHaveLength(24);
    expect(p.hue).toBe(0);
    expect(p.links).toHaveLength(MAX_PLINKS);
    expect(p.links[0].n).toHaveLength(24);
    expect(p.links[0].u).toHaveLength(2048);
    expect(cleanProject({ name: '   ', links: [] })!.name).toBe('Project');
    expect(cleanProject({ links: [] })).toBeNull();
  });
  it('a backup may carry its projects inline, up to 8', () => {
    const projects = Array.from({ length: 10 }, (_, i) => ({ name: 'P' + i, links: [{ n: '', u: 'https://a.example.com' }] }));
    expect((links.clean({ projects }).projects as unknown[]).length).toBe(8);
  });
});

describe('birthdays, events and cities', async () => {
  const ev = await import('../../src/widgets/w/ev');
  const world = await face('world');
  const { dayKey, plusDays } = await import('../../src/widgets/kit');
  it('keeps good events only, at most 50, and counts the years to the next birthday', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ n: 'E' + i, k: 'e', d: '2030-01-01' }));
    expect(ev.cleanEv([...many, { n: '', d: '2030-01-01' }, { n: 'x', d: 'bad' }])).toHaveLength(50);
    const soon = dayKey(plusDays(2)).replace(/^\d{4}/, '2000');
    const next = ev.nextOf({ n: 'Sam', k: 'b', d: soon, yr: true });
    expect(next.in).toBe(2);
    expect(ev.more(next)).toBe(`turns ${plusDays(2).getFullYear() - 2000}`);
    expect(ev.nextOf({ n: 'Old', k: 'e', d: '2001-01-01', yr: false }).in).toBe(-1);
    expect(ev.takeEv({ ev: [{ n: 'Sam', k: 'b', d: soon, yr: true }] })).toBe(true);
    expect(ev.evDays().has(dayKey(plusDays(2)))).toBe(true);
  });
  it('drops time zones the browser does not know', () => {
    const d = world.clean({ cities: [['Home', 'Asia/Dhaka'], ['Nowhere', 'Not/AZone']] }) as { cities: string[][] };
    expect(d.cities).toEqual([['Home', 'Asia/Dhaka']]);
  });
});
