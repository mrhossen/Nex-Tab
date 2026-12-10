// The photo browser: free photos from Wikimedia Commons in twelve categories. Each category opens on 24
// photos picked by hand, then More from Wikimedia adds live results, and the search box looks through the
// featured photos. Use this photo downloads one, shrinks it and saves it in Your photos with its credit.
// Loaded only when it opens. Nothing is asked of Wikimedia until Continue is pressed on its first-use notice.
// This file does not go online itself: every request is in ui/commons.ts.
import './frame.css';
import './browse.css';
import { $, app, node, stage } from '../app';
import { toPhoto } from '../save';
import { COMMONS } from '../core/paint';
import { CATS, type Cat } from '../core/settings';
import { byTitles, download, picked, search, type Pic } from '../ui/commons';
import { addPhoto, MAX_PHOTOS } from '../ui/photo';
import { offline } from '../core/flags';

const OFF = 'Offline is on, so nothing goes online. Turn it off in Settings, Privacy.';
const unreached = () => (offline() ? OFF : 'Wikimedia Commons could not be reached. Check your connection, then try again.');

/** Where More from Wikimedia looks: the featured-picture categories on Commons behind each of ours. */
const F = 'Featured pictures of ';
const inc = (...names: string[]) => `incategory:"${names.map((n) => F + n).join('|')}"`, deep = (name: string) => `deepcat:"${F}${name}"`;
const Q: Record<Cat, string[]> = {
  nature: [inc('landscapes', 'mountains', 'volcanoes'), inc('lakes', 'coasts', 'beaches', 'waterfalls', 'bodies of water', 'islands'), inc('forests', 'trees'), inc('clouds', 'sunsets', 'twilights', 'aurora', 'snow', 'ice')],
  city: [inc('cityscapes')],
  animal: [deep('mammals'), deep('birds')],
  travel: [inc('World Heritage Sites', 'castles', 'palaces', 'Buddhist temples', 'Hindu temples', 'monuments and memorials', 'ruins', 'temples', 'mosques', 'archaeological sites', 'lighthouses', 'fortresses')],
  food: [deep('food'), deep('fruit')],
  sport: [deep('sports')],
  tech: [deep('machines'), inc('optical devices', 'electronics', 'computers', 'robots', 'spacecraft', 'scientific instruments')],
  space: [inc('galaxies', 'taken from satellites', 'astronomy', 'the Sun', 'Earth from space')],
  flower: [deep('flowers')],
  arch: [inc('architecture', 'buildings', 'bridges', 'building interiors', 'towers', 'railway stations')],
  art: [inc('paintings', 'paintings from Italy', 'paintings from France', 'paintings from the Netherlands', 'sculptures')],
  night: ['incategory:"Featured night photography"'],
};
/** Every featured picture on Commons carries this statement. The search box looks only through those. */
const FEATURED = 'haswbstatement:P6731=Q63348049 ';
/** The first-use notice has been accepted on this computer. */
const OK = 'nx-pb-ok';
/** Live results are kept on this computer for a week, at most 48 for each category. */
const KEEP = 'nx-pb-', WEEK = 6048e5;

const el = node('div', { id: 'pb', className: 'pb', hidden: true });
el.innerHTML =
  '<div class="pb-nav surface"><div class="pb-head"><h2>Free photos</h2><p class="note">From Wikimedia Commons</p></div><div class="pb-list" id="pbList" role="tablist" aria-label="Categories"></div>' +
  '<div class="pb-foot"><p class="note" id="pbRoom"></p><button class="pb-btn primary" id="pbDone" type="button">Done</button></div></div>' +
  '<div class="pb-main"><form class="pb-bar surface" id="pbForm" role="search"><input class="mini grow" id="pbQ" type="search" maxlength="60" placeholder="Search featured photos, such as beach or autumn" aria-label="Search featured photos on Wikimedia Commons" autocomplete="off"><button class="pb-btn" type="submit">Search</button></form>' +
  '<p class="pb-say" id="pbSay" aria-live="polite"></p><div class="pb-grid" id="pbGrid"></div>' +
  '<div class="pb-sel surface" id="pbSel" hidden><div class="pb-about"><b id="pbTitle"></b><span class="note" id="pbBy"></span><a id="pbLink" target="_blank" rel="noopener noreferrer">Open its page on Wikimedia Commons</a></div><button class="pb-btn primary" id="pbUse" type="button">Use this photo</button></div></div>' +
  '<div class="pb-ask surface" id="pbAsk" role="dialog" aria-labelledby="pbAskT" hidden><h2 id="pbAskT">Photos from Wikimedia Commons</h2>' +
  '<p>These photos come from Wikimedia Commons, a free media library. To show them, Nex Tab asks Wikimedia for them, so Wikimedia sees your IP address, as any website would. Words you type in the search box go to Wikimedia too.</p>' +
  '<p>Nothing else is sent, and nothing is downloaded until you choose Continue.</p><div class="pb-row"><button class="pb-btn" id="pbNo" type="button">Not now</button><button class="pb-btn primary" id="pbYes" type="button">Continue</button></div></div>';
stage.append(el);
const list = $('pbList'), grid = $('pbGrid'), sel = $('pbSel'), useBtn = $<HTMLButtonElement>('pbUse'), input = $<HTMLInputElement>('pbQ'), ask = $('pbAsk');
const say = (msg: string) => ($('pbSay').textContent = msg);
const moreBtn = node('button', { type: 'button', className: 'pb-th pb-more', textContent: 'More from Wikimedia' });

const st = { cat: 'nature' as Cat, q: '', sel: null as Pic | null, busy: false, turn: 0 };
/** What each category shows, for as long as the page is open: its picked photos, then the live ones. */
const mem: Partial<Record<Cat, Pic[]>> = {};
const inLib = (p: Pic) => app.lib.findIndex((m) => m.credit?.url === p.credit.url);

/** Live results kept from earlier, if they are less than a week old. Anything not shaped like a photo is dropped. */
function kept(cat: Cat): Pic[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEEP + cat) || 'null');
    if (Date.now() - v.at < WEEK) return (v.pics as Pic[]).filter((p) => p && typeof p.t === 'string' && typeof p.src === 'string' && p.src.startsWith('https://') && typeof p.credit?.url === 'string' && p.credit.url.startsWith(COMMONS));
  } catch {
    /* nothing kept, or storage is blocked */
  }
  return [];
}
function keep(cat: Cat, pics: Pic[]): void {
  try {
    const old = JSON.parse(localStorage.getItem(KEEP + cat) || 'null'), fresh = old && Date.now() - old.at < WEEK;
    localStorage.setItem(KEEP + cat, JSON.stringify({ at: fresh ? old.at : Date.now(), pics: [...(fresh ? old.pics : []), ...pics].slice(0, 48) }));
  } catch {
    /* storage is full or blocked: the results still show now */
  }
}

function nav(): void {
  list.replaceChildren(...CATS.map(([v, name]) => {
    const on = !st.q && v === st.cat;
    const b = node('button', { type: 'button', className: 'pb-item', textContent: name, tabIndex: on ? 0 : -1 });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(on));
    b.addEventListener('click', () => void show(v));
    return b;
  }));
  $('pbRoom').textContent = `${app.lib.length} of ${MAX_PHOTOS} places in your photos used.`;
}
list.addEventListener('keydown', (e) => {
  const step = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
  if (!step) return;
  e.preventDefault();
  const at = CATS.findIndex(([v]) => v === st.cat);
  void show(CATS[(at + step + CATS.length) % CATS.length][0]).then(() => list.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
});

function pick(p: Pic | null, tile?: HTMLElement): void {
  st.sel = p;
  grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  tile?.setAttribute('aria-pressed', 'true');
  sel.hidden = !p;
  if (!p) return;
  $('pbTitle').textContent = p.credit.title;
  $('pbBy').textContent = [p.credit.by && 'by ' + p.credit.by, p.credit.license, `${p.w} × ${p.h}`].filter(Boolean).join(' · ');
  $<HTMLAnchorElement>('pbLink').href = p.credit.url;
  useBtn.textContent = inLib(p) < 0 ? 'Use this photo' : 'Show this photo';
}
function tile(p: Pic): HTMLElement {
  const b = node('button', { type: 'button', className: 'pb-th', title: p.credit.title });
  b.setAttribute('aria-pressed', 'false');
  b.toggleAttribute('data-in', inLib(p) >= 0);
  // No cookies and no referrer go with a thumbnail either.
  b.append(node('img', { alt: p.credit.title, loading: 'lazy', decoding: 'async', crossOrigin: 'anonymous', referrerPolicy: 'no-referrer', src: p.src }));
  b.addEventListener('click', () => pick(p, b));
  b.addEventListener('dblclick', () => void use());
  return b;
}
// Arrow keys move through the grid.
grid.addEventListener('keydown', (e) => {
  const tiles = [...grid.querySelectorAll<HTMLElement>('.pb-th')], at = tiles.indexOf(document.activeElement as HTMLElement);
  const cols = tiles.filter((t) => t.offsetTop === tiles[0]?.offsetTop).length;
  const step = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols } as Record<string, number>)[e.key];
  if (!step || at < 0) return;
  e.preventDefault();
  tiles[Math.min(tiles.length - 1, Math.max(0, at + step))].focus();
});

let run = 0;
/** Fills the grid from a request. A newer request wins, and a failed one offers Try again. */
async function load(get: () => Promise<Pic[]>, empty: string, more: boolean): Promise<void> {
  const my = ++run;
  pick(null);
  grid.replaceChildren();
  say('Loading photos…');
  try {
    const pics = await get();
    if (my !== run) return;
    grid.replaceChildren(...pics.map(tile), ...(more ? [moreBtn] : []));
    grid.scrollTop = 0;
    say(pics.length ? '' : empty);
  } catch {
    if (my !== run) return;
    const again = node('button', { type: 'button', className: 'pb-btn', textContent: 'Try again' });
    again.addEventListener('click', () => void load(get, empty, more));
    grid.replaceChildren(again);
    say(unreached());
  }
}
async function show(cat: Cat): Promise<void> {
  st.cat = cat;
  st.q = input.value = '';
  nav();
  await load(async () => (mem[cat] ??= [...(await byTitles(await picked(cat))), ...kept(cat)]), 'These photos are not available right now.', true);
}
$('pbForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = input.value.replace(/\s+/g, ' ').trim();
  if (!q) return void show(st.cat);
  st.q = q;
  nav();
  void load(() => search(FEATURED + q), 'No featured photos match that. Try another word.', false);
});

/** More from Wikimedia: up to 24 photos not shown yet, in a new order each time. */
moreBtn.addEventListener('click', async () => {
  const cat = st.cat, shown = mem[cat], qs = Q[cat];
  if (!shown || st.busy) return;
  st.busy = moreBtn.disabled = true;
  say('Asking Wikimedia for more…');
  let got: Pic[] = [], failed = 0;
  // A category with several searches takes them in turn. If one fails, the next is tried.
  for (let n = 0; n < qs.length && !got.length; n++) {
    try {
      const have = new Set(shown.map((p) => p.t));
      got = (await search(qs[(st.turn + n) % qs.length], true)).filter((p) => !have.has(p.t)).slice(0, 24);
    } catch {
      failed++;
    }
  }
  st.turn++;
  st.busy = moreBtn.disabled = false;
  if (cat !== st.cat || st.q) return;
  shown.push(...got);
  keep(cat, got);
  moreBtn.before(...got.map(tile));
  say(got.length ? `${got.length} more photos added below.` : failed ? unreached() : 'Nothing new came back this time. Try again.');
});

/** Use this photo: download it, shrink it, save it in Your photos with its credit and make it the background. */
async function use(): Promise<void> {
  const p = st.sel;
  if (!p || st.busy) return;
  const turn = app.s.wpRotate === 'off' ? 'It is the background now.' : 'It takes its turn with your other photos.';
  const have = inLib(p);
  if (have >= 0) {
    toPhoto({ wpPick: have, wpPre: '', potd: false });
    return void say('This photo is already in your photos. ' + turn);
  }
  if (app.lib.length >= MAX_PHOTOS) return void say(`${MAX_PHOTOS} photos is the limit. Remove one under Settings, Look, then add this one.`);
  st.busy = useBtn.disabled = true;
  say('Downloading the photo…');
  try {
    const got = await download(p.t);
    toPhoto({ wpPick: await addPhoto(got.blob, got.credit), wpPre: '', potd: false });
    say('Added to your photos. ' + turn);
    grid.querySelector('[aria-pressed="true"]')?.toggleAttribute('data-in', true);
    useBtn.textContent = 'Show this photo';
    nav();
  } catch {
    say(offline() ? OFF : 'The photo could not be downloaded. Check your connection, then try again.');
  }
  st.busy = useBtn.disabled = false;
}
useBtn.addEventListener('click', () => void use());

function close(): void {
  run++;
  delete stage.dataset.pb;
  el.hidden = true;
  grid.replaceChildren();
  document.removeEventListener('keydown', esc, true);
  document.getElementById('gear')?.focus();
}
function esc(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.stopPropagation();
  close();
}
$('pbDone').addEventListener('click', close);
$('pbNo').addEventListener('click', close);
$('pbYes').addEventListener('click', () => {
  try {
    localStorage.setItem(OK, '1');
  } catch {
    /* storage is blocked: the notice shows again next time */
  }
  start();
});
function start(): void {
  ask.hidden = true;
  delete el.dataset.ask;
  void show(st.cat).then(() => list.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true }));
}

export function open(): void {
  stage.dataset.pb = '';
  el.hidden = false;
  document.addEventListener('keydown', esc, true);
  nav();
  let ok = false;
  try {
    ok = localStorage.getItem(OK) === '1';
  } catch {
    /* storage is blocked: ask each time */
  }
  if (ok) return start();
  // The first time, nothing loads until Continue.
  el.dataset.ask = '';
  ask.hidden = false;
  say('');
  $('pbYes').focus();
}
