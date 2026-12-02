import { describe, expect, it } from 'vitest';
import { cleanData } from '../../src/widgets/bodies';

describe('widget data checks', () => {
  it('limits notes and to-do lists', () => {
    expect((cleanData('note', { text: 'x'.repeat(5000), color: 9 }) as { text: string; color: number }).text).toHaveLength(2000);
    expect(cleanData('note', { color: 9 }).color).toBe(0);
    const items = Array.from({ length: 15 }, (_, i) => ({ t: 'task ' + i, done: i % 2 === 0 }));
    expect((cleanData('todo', { items: [...items, { t: '   ' }, null] }).items as unknown[]).length).toBe(10);
  });
  it('drops bad dates and keeps the last 60 habit days', () => {
    expect(cleanData('countdown', { title: 'Launch', date: '2026-13-45x' }).date).toBe('');
    const days = Array.from({ length: 80 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, '0')}`);
    const h = cleanData('habits', { list: [{ name: 'Read', days: [...days, 'nope'] }] }).list as { days: string[] }[];
    expect(h[0].days).toHaveLength(60);
  });
  it('keeps a running timer and caps a paused one', () => {
    expect(cleanData('timer', { mode: 'break', endsAt: 123 })).toMatchObject({ mode: 'break', endsAt: 123, left: null });
    expect(cleanData('timer', { left: 1e12 }).left).toBe(25 * 60e3);
  });
});

describe('project links', () => {
  it('keeps the card small and checks its project ids', async () => {
    const d = cleanData('links', { order: ['ab1', 'ab1', 'BAD!', 7, 'cd2'], cur: 1, junk: 'x' });
    expect(d).toEqual({ order: ['ab1', 'cd2'], cur: 1 });
    expect(cleanData('links', { cur: -2 }).cur).toBe(0);
  });
  it('limits projects, links, names and addresses', async () => {
    const { cleanProject, MAX_PLINKS } = await import('../../src/widgets/links');
    const links = Array.from({ length: 20 }, (_, i) => ({ n: 'n'.repeat(40), u: `https://x${i}.example.com/` + 'a'.repeat(3000) }));
    const p = cleanProject({ name: '  ' + 'P'.repeat(40), hue: 99, links: [...links, { u: 'javascript:alert(1)' }, { u: 'ftp://x' }, null] })!;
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
    expect((cleanData('links', { projects }).projects as unknown[]).length).toBe(8);
  });
});
