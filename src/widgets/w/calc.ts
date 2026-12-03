// The Calculator's own small parser, never eval: + - × ÷ ^, brackets, "18% of 240", and units ("5 kg in lb").

const U: Record<string, [string, number]> = {
  mm: ['l', 1e-3], cm: ['l', 1e-2], m: ['l', 1], km: ['l', 1e3], in: ['l', 0.0254], ft: ['l', 0.3048], yd: ['l', 0.9144], mi: ['l', 1609.344],
  mg: ['w', 1e-3], g: ['w', 1], kg: ['w', 1e3], oz: ['w', 28.349523125], lb: ['w', 453.59237], st: ['w', 6350.29318],
  ml: ['v', 1e-3], l: ['v', 1], cup: ['v', 0.2365882365], floz: ['v', 0.0295735295625], gal: ['v', 3.785411784], pt: ['v', 0.473176473],
  c: ['t', 0], f: ['t', 0], k: ['t', 0],
};
const ALIAS: Record<string, string> = { inch: 'in', inches: 'in', feet: 'ft', foot: 'ft', mile: 'mi', miles: 'mi', meter: 'm', meters: 'm', metre: 'm', metres: 'm', gram: 'g', grams: 'g', kilo: 'kg', kilos: 'kg', pound: 'lb', pounds: 'lb', lbs: 'lb', ounce: 'oz', ounces: 'oz', liter: 'l', liters: 'l', litre: 'l', litres: 'l', cups: 'cup', gallon: 'gal', gallons: 'gal', '°c': 'c', '°f': 'f', celsius: 'c', fahrenheit: 'f', kelvin: 'k' };
const unit = (s: string) => {
  const k = s.toLowerCase();
  return U[k] ? k : ALIAS[k];
};
const toC = (v: number, u: string) => (u === 'f' ? ((v - 32) * 5) / 9 : u === 'k' ? v - 273.15 : v);
const fromC = (v: number, u: string) => (u === 'f' ? (v * 9) / 5 + 32 : u === 'k' ? v + 273.15 : v);

/** Works out a sum. Returns the answer, with its unit when converting, or null when it is not a sum yet. */
export function calc(src: string): { v: number; u?: string } | null {
  const conv = /^(.+?)\s*([a-z°]+)\s+(?:in|to)\s+([a-z°]+)\s*$/i.exec(src.trim());
  if (conv) {
    const a = unit(conv[2]), b = unit(conv[3]), n = expr(conv[1]);
    if (!a || !b || n === null || U[a][0] !== U[b][0]) return null;
    return { v: +(U[a][0] === 't' ? fromC(toC(n, a), b) : (n * U[a][1]) / U[b][1]).toFixed(4), u: b === 'c' || b === 'f' ? '°' + b.toUpperCase() : b === 'k' ? 'K' : b };
  }
  const v = expr(src);
  return v === null ? null : { v };
}
export function expr(src: string): number | null {
  const s = src.replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/−/g, '-').replace(/\s+/g, '').replace(/%of/gi, '%*');
  let i = 0;
  const peek = () => s[i], eat = (c: string) => (s[i] === c ? (i++, true) : false);
  const atom = (): number => {
    if (eat('-')) return -atom();
    if (eat('+')) return atom();
    let v: number;
    if (eat('(')) {
      v = sum();
      if (!eat(')')) throw 0;
    } else {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw 0;
      i += m[0].length;
      v = +m[0];
    }
    while (eat('%')) v /= 100;
    return v;
  };
  const pow = (): number => {
    const v = atom();
    return eat('^') ? v ** pow() : v;
  };
  const prod = (): number => {
    let v = pow();
    for (;;) {
      if (eat('*')) v *= pow();
      else if (eat('/')) v /= pow();
      else if (peek() === '(') v *= pow();
      else return v;
    }
  };
  function sum(): number {
    let v = prod();
    for (;;) {
      if (eat('+')) v += addend(v);
      else if (eat('-')) v -= addend(v);
      else return v;
    }
  }
  // "200 + 10%" adds 10% of 200, as on a pocket calculator.
  const addend = (base: number) => {
    const at = i, v = prod();
    return /^[\d.]+%$/.test(s.slice(at, i)) ? base * v : v;
  };
  try {
    if (!s) return null;
    const v = sum();
    return i === s.length && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}
export const show = (v: number) => (Math.abs(v) >= 1e15 || (v !== 0 && Math.abs(v) < 1e-9) ? v.toExponential(6) : String(+(+v.toFixed(10)).toPrecision(12))).replace(/\B(?=(\d{3})+(?!\d))(?<!\.\d*)/g, ',');
