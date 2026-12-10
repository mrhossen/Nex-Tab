// Ready-made looks: ten whole looks in one press. Each one is a set of choices that already exist (theme,
// light or dark, background, palette, glass, bookmark style), so every one is a combination that the readability
// audit (tests/e2e/audit.spec.ts) already measures. A unit test holds them to that.
import type { Look } from './look';

const base = { strength: 'regular', tod: false, dim: 15, bmSize: 'm', bmIcon: 'site', bmLabels: true } as const;
/** Name, the look, and two colors for its small preview. */
export const LOOKS: { id: string; name: string; look: Look; sw: [string, string] }[] = [
  { id: 'paper', name: 'Paper', sw: ['#f3f4f7', '#ffffff'], look: { ...base, theme: 'minimal', scheme: 'light', bg: 'glow', wall: '1', bmShape: 'squircle', bmFill: 'plain' } },
  { id: 'ink', name: 'Ink', sw: ['#101217', '#262a33'], look: { ...base, theme: 'minimal', scheme: 'dark', bg: 'glow', wall: '1', bmShape: 'circle', bmFill: 'outline' } },
  { id: 'aurora', name: 'Aurora', sw: ['#c9b8ff', '#9fe3ff'], look: { ...base, theme: 'glass', scheme: 'light', bg: 'glow', wall: '1', bmShape: 'squircle', bmFill: 'plain' } },
  { id: 'lagoon', name: 'Lagoon', sw: ['#7fd6e6', '#5b9cf2'], look: { ...base, theme: 'glass', scheme: 'light', bg: 'swirl', wall: '2', bmShape: 'squircle', bmFill: 'tint' } },
  { id: 'peach', name: 'Peach', sw: ['#ffc6a5', '#ff9fb0'], look: { ...base, theme: 'glass', scheme: 'light', bg: 'halo', wall: '3', bmShape: 'squircle', bmFill: 'solid' } },
  { id: 'sage', name: 'Sage', sw: ['#cfdcc6', '#a8c3a0'], look: { ...base, theme: 'glass', scheme: 'light', bg: 'plain', wall: '8', bmShape: 'square', bmFill: 'plain', strength: 'subtle' } },
  { id: 'rose', name: 'Rose', sw: ['#f6c2d2', '#e79bb8'], look: { ...base, theme: 'glass', scheme: 'light', bg: 'gradient', wall: '9', bmShape: 'pill', bmFill: 'plain' } },
  { id: 'graphite', name: 'Graphite', sw: ['#2b2e35', '#4a4f5a'], look: { ...base, theme: 'glass', scheme: 'dark', bg: 'bokeh', wall: '12', bmShape: 'squircle', bmFill: 'solid', dim: 25 } },
  { id: 'night', name: 'Night sky', sw: ['#0b1028', '#2a3a7a'], look: { ...base, theme: 'glass', scheme: 'dark', bg: 'stars', wall: '1', bmShape: 'circle', bmFill: 'tint', strength: 'strong' } },
  { id: 'nebula', name: 'Nebula', sw: ['#2a0f3d', '#7b2d7f'], look: { ...base, theme: 'glass', scheme: 'dark', bg: 'nebula', wall: '1', bmShape: 'squircle', bmFill: 'outline', dim: 20 } },
];
/** The look's choices that the page has now, so a look can be undone. */
export const lookOf = (s: Look): Look => {
  const k = Object.keys(LOOKS[0].look) as (keyof Look)[];
  return Object.fromEntries(k.map((x) => [x, s[x]])) as unknown as Look;
};
