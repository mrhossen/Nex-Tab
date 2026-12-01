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
