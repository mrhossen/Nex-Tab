import { describe, expect, it } from 'vitest';
import { readPages } from '../../src/core/pages';

describe('readPages', () => {
  it('turns the bookmark sets on screen into pages when none are saved', () => {
    expect(readPages(undefined, 1)).toEqual([{ n: 0 }]);
    expect(readPages(null, 2)).toEqual([{ n: 0 }, { n: 1 }]);
    expect(readPages([], 3)).toEqual([{ n: 0 }, { n: 1 }, { n: 2 }]);
  });

  it('keeps the saved order and drops bad or repeated entries', () => {
    const got = readPages([{ n: 2, ic: 'code' }, { n: 2 }, { n: 7 }, { n: 'x' }, null, { n: 0, ic: 'Not An Icon!' }], 1);
    expect(got).toEqual([{ n: 2, ic: 'code' }, { n: 0 }]);
  });

  it('checks a page layout and keeps only the page keys', () => {
    const [p] = readPages([{ n: 1, lay: { layout: 'left', search: false, theme: 'glass' } }], 1);
    expect(p.lay?.layout).toBe('left');
    expect(p.lay?.search).toBe(false);
    expect(p.lay && 'theme' in p.lay).toBe(false);
  });
});
