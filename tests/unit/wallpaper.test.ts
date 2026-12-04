import { describe, expect, it } from 'vitest';
import { photoFor, readLib, readPhotoMeta, type PhotoMeta } from '../../src/core/paint';
import { CATS, DEFAULTS, readSettings, type Settings } from '../../src/core/settings';

const photo = (id: string): PhotoMeta => ({ id, avg: '#336699', hue: 210, lum: 0.4 });
const glass = (patch: Partial<Settings> = {}): Settings => ({ ...DEFAULTS, theme: 'glass', bg: 'photo', ...patch });

describe('wallpaper settings', () => {
  it('defaults keep one photo, filled, centered and sharp', () => {
    const s = readSettings({});
    expect([s.wpFit, s.wpRotate, s.wpX, s.wpY, s.wpBlur, s.wpPick, s.wpDark, s.potd, s.daily, s.bgPrev]).toEqual(['fill', 'off', 50, 50, 0, 0, -1, false, '', 'glow']);
  });
  it('clamps and rounds numbers, and rejects bad values', () => {
    const s = readSettings({ wpX: 140, wpY: -3, wpBlur: 7, wpPick: 19, wpDark: -7, wpFit: 'zoom', wpRotate: 'hour', bgPrev: 'photo', potd: 'yes', daily: 'cars' });
    expect([s.wpX, s.wpY, s.wpBlur, s.wpPick, s.wpDark, s.wpFit, s.wpRotate, s.bgPrev, s.potd, s.daily]).toEqual([100, 0, 8, 11, -1, 'fill', 'off', 'glow', false, '']);
    expect(readSettings({ wpPick: 9, wpDark: 11 })).toMatchObject({ wpPick: 9, wpDark: 11 });
    expect(readSettings({ bgPrev: 'nebula' }).bgPrev).toBe('nebula');
  });
  it('keeps the Photo of the day switch from before 0.15 as the picture of the day, and takes a category', () => {
    expect(readSettings({ potd: true })).toMatchObject({ potd: true, daily: '' });
    expect(readSettings({ potd: true, daily: 'space' })).toMatchObject({ potd: true, daily: 'space' });
    expect(CATS.map(([v]) => v)).toEqual(['nature', 'city', 'animal', 'travel', 'food', 'sport', 'tech', 'space', 'flower', 'arch', 'art', 'night']);
  });
});

describe('photo list', () => {
  it('turns the single photo from before 0.7 into photo 1', () => {
    const lib = readLib({ avg: '#112233', hue: 20, lum: 0.3 });
    expect(lib).toEqual([{ id: 'current', avg: '#112233', hue: 20, lum: 0.3 }]);
  });
  it('keeps up to 12 valid photos and drops broken ones', () => {
    const raw = [...Array(14)].map((_, i) => ({ id: 'p' + i, avg: '#000000', hue: null, lum: 0.1 }));
    raw.splice(1, 0, { id: 'bad', avg: 'red' } as never);
    expect(readLib(raw).map((m) => m.id)).toEqual([...Array(12)].map((_, i) => 'p' + i));
    expect(readLib(null)).toEqual([]);
  });
  it('keeps a credit only when its link goes to Wikimedia Commons', () => {
    const credit = { title: 'Green hills', by: 'Jo Doe', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Green_Hills.jpg' };
    expect(readPhotoMeta({ avg: '#000000', credit })?.credit).toEqual(credit);
    for (const url of ['javascript:alert(1)', 'https://commons.wikimedia.org.example.com/x', 'http://commons.wikimedia.org/wiki/File:X.jpg', '']) {
      expect(readPhotoMeta({ avg: '#000000', credit: { ...credit, url } })?.credit).toBeUndefined();
    }
    expect(readPhotoMeta({ avg: '#000000', day: '2026-12-05', cat: 'space' })?.cat).toBe('space');
    expect(readPhotoMeta({ avg: '#000000', cat: '../x' })?.cat).toBeUndefined();
  });
  it('only accepts a small image data URL as the blurred copy', () => {
    expect(readPhotoMeta({ avg: '#000000', tiny: 'data:image/webp;base64,AAAA' })?.tiny).toBe('data:image/webp;base64,AAAA');
    expect(readPhotoMeta({ avg: '#000000', tiny: 'javascript:alert(1)' })?.tiny).toBeUndefined();
    expect(readPhotoMeta({ avg: '#000000', tiny: 'data:image/webp;base64,"x' })?.tiny).toBeUndefined();
  });
});

describe('which photo shows', () => {
  const lib = ['a', 'b', 'c'].map(photo);
  it('is none outside Glass on Photo, or without photos', () => {
    expect(photoFor({ ...glass(), theme: 'minimal' }, lib, null, 0)).toBeNull();
    expect(photoFor(glass({ bg: 'glow' }), lib, null, 0)).toBeNull();
  });
  it('is a ready-made photo when chosen, and Dusk when this computer has none of yours', () => {
    expect(photoFor(glass(), [], null, 0)?.id).toBe('pre-dusk');
    expect(photoFor(glass({ wpPre: 'aurora' }), lib, null, 0)?.id).toBe('pre-aurora');
    expect(photoFor(glass({ wpPre: 'aurora' }), lib, null, 0)!.lum).toBeLessThan(0.3);
    expect(readSettings({ wpPre: 'mars' }).wpPre).toBe('');
  });
  it('is the chosen one with Never, and photo 1 when that number is missing here', () => {
    expect(photoFor(glass({ wpPick: 1 }), lib, null, 0)?.id).toBe('b');
    expect(photoFor(glass({ wpPick: 5 }), lib, null, 0)?.id).toBe('a');
  });
  it('moves on with each tab', () => {
    expect([0, 1, 2, 3].map((n) => photoFor(glass({ wpRotate: 'tab' }), lib, null, n)?.id)).toEqual(['a', 'b', 'c', 'a']);
  });
  it('is the same all day with Every day', () => {
    const day = photoFor(glass({ wpRotate: 'day' }), lib, null, 0)?.id;
    expect(photoFor(glass({ wpRotate: 'day' }), lib, null, 7)?.id).toBe(day);
  });
  it('uses the dark mode photo with Dark, and leaves it out of the light rotation', () => {
    expect(photoFor(glass({ scheme: 'dark', wpDark: 2 }), lib, null, 0)?.id).toBe('c');
    expect([0, 1, 2].map((n) => photoFor(glass({ wpRotate: 'tab', wpDark: 2, scheme: 'light' }), lib, null, n)?.id)).toEqual(['a', 'b', 'a']);
  });
  it('prefers the photo of the day when it is on and downloaded', () => {
    const potd = { ...photo('potd'), day: '2026-12-02' };
    expect(photoFor(glass({ potd: true }), lib, potd, 0)?.id).toBe('potd');
    expect(photoFor(glass({ potd: true }), lib, null, 0)?.id).toBe('a');
    expect(photoFor(glass({ potd: false }), lib, potd, 0)?.id).toBe('a');
  });
});
