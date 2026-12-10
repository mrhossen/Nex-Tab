import { describe, expect, it } from 'vitest';
import { inHours, readAt, readPages } from '../../src/core/pages';
import { parse } from '../../src/core/bmfile';

describe('page schedule', () => {
  it('keeps only real days and times', () => {
    expect(readAt({ d: 62, s: 540, e: 1020 })).toEqual({ d: 62, s: 540, e: 1020 });
    for (const bad of [null, {}, { d: 0, s: 1, e: 2 }, { d: 128, s: 1, e: 2 }, { d: 1, s: 5, e: 5 }, { d: 1, s: -1, e: 2 }, { d: 1, s: 1, e: 1440 }, { d: 1.5, s: 1, e: 2 }, { d: '1', s: 1, e: 2 }])
      expect(readAt(bad)).toBeNull();
  });
  it('covers its hours on its days, past midnight too', () => {
    const mon10 = new Date(2026, 11, 7, 10, 0); // a Monday
    expect(inHours(62, 540, 1020, mon10)).toBe(true);
    expect(inHours(62, 540, 1020, new Date(2026, 11, 7, 17, 0))).toBe(false);
    expect(inHours(62, 540, 1020, new Date(2026, 11, 6, 10, 0))).toBe(false); // Sunday
    expect(inHours(127, 1320, 360, new Date(2026, 11, 7, 23, 30))).toBe(true);
    expect(inHours(127, 1320, 360, new Date(2026, 11, 7, 2, 0))).toBe(true);
    expect(inHours(127, 1320, 360, new Date(2026, 11, 7, 12, 0))).toBe(false);
  });
  it('reads a page background and schedule, and drops bad ones', () => {
    const [p, q] = readPages([{ n: 0, look: { bg: 'ocean', wall: '3', dim: 20, theme: 'minimal' }, at: { d: 2, s: 60, e: 120 } }, { n: 1, look: 'x', at: { d: 0 } }], 2);
    expect(p.look).toMatchObject({ bg: 'ocean', wall: '3', dim: 20 });
    expect(p.look).not.toHaveProperty('theme');
    expect(p.at).toEqual({ d: 2, s: 60, e: 120 });
    expect(q).toEqual({ n: 1 });
  });
});

const FILE = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file. -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="https://github.com/" ADD_DATE="1" ICON="data:image/png;base64,AAAA">GitHub</A>
        <DT><A HREF="javascript:alert(1)">Bad</A>
        <DT><A HREF="https://www.example.com/a">  </A>
        <DT><H3>Dev</H3>
        <DL><p>
            <DT><A HREF="https://developer.mozilla.org/en-US/">MDN <b>docs</b></A>
            <DT><A HREF="file:///etc/passwd">File</A>
        </DL><p>
        <DT><H3>Empty</H3>
        <DL><p>
        </DL><p>
    </DL><p>
    <DT><A HREF="http://news.ycombinator.com">Hacker News</A>
</DL><p>
`;

describe('import a bookmarks file', () => {
  it('lists each folder with its web links only', () => {
    expect(parse(FILE)).toEqual([
      { name: 'Bookmarks', items: [{ name: 'Hacker News', url: 'http://news.ycombinator.com' }] },
      { name: 'Bookmarks bar', items: [{ name: 'GitHub', url: 'https://github.com' }, { name: 'example.com', url: 'https://www.example.com/a' }] },
      { name: 'Dev', items: [{ name: 'MDN docs', url: 'https://developer.mozilla.org/en-US' }] },
    ]);
  });
  it('turns down anything that is not a bookmarks file', () => {
    expect(parse('<html><body><a href="https://a.com">a</a></body></html>')).toBeNull();
    expect(parse('{"roots":{}}')).toBeNull();
    expect(parse('<!DOCTYPE NETSCAPE-Bookmark-file-1><p>no list</p>')).toBeNull();
  });
});
