import { describe, expect, it } from 'vitest';
import { classify, webAddress } from '../../src/core/classify';

const address: [string, string][] = [
  ['github.com', 'https://github.com'],
  ['GitHub.com', 'https://GitHub.com'],
  ['www.github.com', 'https://www.github.com'],
  ['github.com/mrhossen', 'https://github.com/mrhossen'],
  ['example.com/page?x=1#top', 'https://example.com/page?x=1#top'],
  ['https://example.com/page', 'https://example.com/page'],
  ['http://example.com', 'http://example.com'],
  ['localhost', 'http://localhost'],
  ['localhost:3000', 'http://localhost:3000'],
  ['localhost:3000/api', 'http://localhost:3000/api'],
  ['192.168.0.1', 'http://192.168.0.1'],
  ['127.0.0.1:8080', 'http://127.0.0.1:8080'],
  ['10.0.0.5/admin', 'http://10.0.0.5/admin'],
  ['news.ycombinator.com', 'https://news.ycombinator.com'],
  ['bbc.co.uk', 'https://bbc.co.uk'],
  ['prothomalo.com.bd', 'https://prothomalo.com.bd'],
  ['my-site.dev', 'https://my-site.dev'],
  ['claude.ai', 'https://claude.ai'],
  ['vercel.app', 'https://vercel.app'],
  ['chrome://settings', 'chrome://settings'],
  ['chrome://extensions/', 'chrome://extensions/'],
  ['about:blank', 'about:blank'],
  ['ftp://files.example.org', 'ftp://files.example.org'],
  ['  github.com  ', 'https://github.com'],
  // Country endings that were missing before 0.16.0.
  ['publico.pt', 'https://publico.pt'],
  ['goo.gl/maps', 'https://goo.gl/maps'],
  ['daraz.lk', 'https://daraz.lk'],
  ['noon.ae', 'https://noon.ae'],
  ['ekantipur.com.np', 'https://ekantipur.com.np'],
  ['lib.rs', 'https://lib.rs'],
];

const search = [
  'best pizza near me',
  'react',
  'what is mv3',
  'node.js',
  'next.js',
  'file.txt',
  'hello',
  '1.5',
  '3.14159',
  'user@example.com',
  '999.1.1.1',
  'github.com is down',
  'javascript:alert(1)',
  'foo://bar',
  'c++',
  '-github.com',
  'example.',
  'main.py',
  'README.md',
  'index.ts',
  'main.go',
];

describe('classify', () => {
  it.each(address)('%s is an address', (text, url) => {
    expect(classify(text)).toEqual({ kind: 'address', url });
  });
  it.each(search)('%s is a search', (text) => {
    expect(classify(text)).toEqual({ kind: 'search', text: text.trim() });
  });
  it('empty text is nothing', () => {
    expect(classify('')).toBeNull();
    expect(classify('   ')).toBeNull();
  });
});

describe('webAddress', () => {
  it('normalises what a bookmark can hold', () => {
    expect(webAddress('github.com')).toBe('https://github.com');
    expect(webAddress('https://example.com/a/')).toBe('https://example.com/a');
    expect(webAddress('localhost:3000')).toBe('http://localhost:3000');
  });
  it('refuses anything that is not a web page', () => {
    expect(webAddress('chrome://settings')).toBeNull();
    expect(webAddress('hello world')).toBeNull();
    expect(webAddress('javascript:alert(1)')).toBeNull();
  });
});
