// Ready-made photos: six landscapes drawn as SVG from a few numbers each, so no image files ship and they stay
// sharp on any screen. Each layer is a ridge line made of two sine waves; sharp ones make mountains.
import type { Preset } from '../core/settings';

type Layer = [color: string, base: number, amp: number, f1: number, f2: number];
interface Scene {
  sky: [string, string, string];
  sun?: [x: number, y: number, r: number, color: string];
  sea?: [string, string];
  sharp?: boolean;
  night?: boolean;
  layers: Layer[];
}
const READY: Record<Preset, Scene> = {
  dusk: { sky: ['#26315f', '#c8668a', '#f4b36c'], sun: [1080, 560, 230, '#ffe7b8'],
    layers: [['#6b3f68', 520, 120, 190, 73], ['#47305a', 600, 90, 230, 84], ['#2b2342', 700, 70, 270, 95], ['#181629', 820, 50, 310, 106]] },
  sunrise: { sky: ['#1f3b73', '#ef8a6c', '#ffd8a0'], sun: [800, 560, 240, '#fff1c9'], sea: ['#3b5c8f', '#14284a'], layers: [['#2c3f6b', 640, 40, 260, 90]] },
  alpine: { sky: ['#6fa6dd', '#b9dbf3', '#eef6fb'], sun: [1250, 230, 150, '#ffffff'], sharp: true,
    layers: [['#a9bedb', 560, 260, 140, 61], ['#6f88ad', 660, 220, 170, 47], ['#3f5679', 790, 160, 120, 39], ['#22324d', 900, 70, 260, 80]] },
  dunes: { sky: ['#f3b77d', '#f8d6a6', '#fdebd0'], sun: [480, 300, 180, '#fff6e0'],
    layers: [['#eaa866', 600, 70, 300, 120], ['#d98c4a', 680, 80, 260, 110], ['#bf6f34', 780, 90, 240, 100], ['#8f4d22', 900, 70, 280, 130]] },
  lake: { sky: ['#8cc6c0', '#cfeadf', '#eef8f1'], sun: [400, 260, 170, '#fffbe8'], sea: ['#7fb5ad', '#2f5b55'],
    layers: [['#6e9e86', 560, 110, 150, 55], ['#3f6f57', 600, 70, 90, 31], ['#24493a', 640, 40, 50, 17]] },
  aurora: { sky: ['#040a1d', '#0c1c3e', '#14335a'], night: true, sharp: true,
    layers: [['#0d1a30', 720, 200, 150, 57], ['#081224', 820, 130, 210, 77], ['#050a16', 920, 60, 300, 110]] },
};

const stop = (o: number | string, c: string, a = '') => `<stop offset="${o}" stop-color="${c}"${a}/>`;
const grad = (id: string, stops: string) => `<linearGradient id="${id}" x2="0" y2="1">${stops}</linearGradient>`;
const cache = new Map<string, string>();

/** The picture as an SVG data URL, drawn once per page. */
export function readySrc(name: Preset): string {
  if (cache.has(name)) return cache.get(name)!;
  const d = READY[name], sun = d.sun, sea = d.sea;
  const ridge = ([col, base, amp, f1, f2]: Layer, k: number) => {
    let path = 'M0 1000';
    for (let x = 0; x <= 1600; x += 16) {
      const y = d.sharp
        ? base - amp * (1 - Math.abs(Math.sin(x / f1 + k * 2.1))) * (0.7 + 0.3 * Math.sin(x / f2))
        : base - amp * (Math.sin(x / f1 + k * 1.7) * 0.6 + Math.sin(x / f2 + k) * 0.25 + 0.4);
      path += `L${x} ${Math.round(y)}`;
    }
    return `<path fill="${col}" d="${path}L1600 1000Z"/>`;
  };
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs>' +
    grad('s', stop(0, d.sky[0]) + stop(0.55, d.sky[1]) + stop(1, d.sky[2])) +
    (sun ? `<radialGradient id="g">${stop(0, sun[3]) + stop(0.22, sun[3], ' stop-opacity=".85"') + stop(1, sun[3], ' stop-opacity="0"')}</radialGradient>` : '') +
    (sea ? grad('w', stop(0, sea[0]) + stop(1, sea[1])) : '') +
    '<filter id="b" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="40"/></filter></defs><rect width="1600" height="1000" fill="url(#s)"/>';
  if (d.night) {
    for (let i = 0; i < 90; i++) svg += `<circle cx="${(i * 397) % 1600}" cy="${(i * 211) % 620}" r="${i % 5 ? 1.2 : 2}" fill="#fff" opacity="${0.35 + (i % 4) * 0.15}"/>`;
    svg += '<g filter="url(#b)" opacity=".8"><ellipse cx="560" cy="300" rx="520" ry="70" fill="#34d399" transform="rotate(-12 560 300)"/><ellipse cx="1100" cy="240" rx="460" ry="55" fill="#22d3ee" transform="rotate(8 1100 240)"/><ellipse cx="900" cy="360" rx="380" ry="40" fill="#a78bfa" transform="rotate(-4 900 360)"/></g>';
  }
  if (sun) svg += `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="url(#g)"/>`;
  svg += d.layers.map(ridge).join('');
  if (sea) {
    const top = d.layers[d.layers.length - 1][1] + 10;
    svg += `<rect y="${top}" width="1600" height="${1000 - top}" fill="url(#w)"/>`;
    if (sun) svg += `<ellipse cx="${sun[0]}" cy="${top + 140}" rx="60" ry="220" fill="${sun[3]}" opacity=".35" filter="url(#b)"/>`;
  }
  const src = 'data:image/svg+xml,' + encodeURIComponent(svg + '</svg>');
  cache.set(name, src);
  return src;
}
