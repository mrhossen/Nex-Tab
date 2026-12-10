// First run: a card under the search bar with three quick choices (look, sites, name). It shows once, on a computer
// where nothing has been set up yet, and loads only then.
import './start.css';
import { $, app, node, saveSet } from '../app';
import { setSettings } from '../save';
import { hostOf, MAX_BOOKMARKS } from '../core/bookmarks';
import { faviconUrl } from '../core/favicon';
import { loadAll } from '../later';

export const DONE = 'nx-start';
const SITES: [string, string][] = [
  ['Google', 'https://www.google.com'], ['YouTube', 'https://www.youtube.com'], ['Gmail', 'https://mail.google.com'],
  ['Facebook', 'https://www.facebook.com'], ['WhatsApp', 'https://web.whatsapp.com'], ['Instagram', 'https://www.instagram.com'],
  ['X', 'https://x.com'], ['LinkedIn', 'https://www.linkedin.com'], ['GitHub', 'https://github.com'],
  ['Wikipedia', 'https://www.wikipedia.org'], ['Reddit', 'https://www.reddit.com'], ['ChatGPT', 'https://chatgpt.com'],
];

const items = () => app.sets[app.s.set].items;
const has = (url: string) => items().some((b) => hostOf(b.url) === hostOf(url));
function toggle(name: string, url: string): void {
  const list = items();
  if (has(url)) list.splice(list.findIndex((b) => hostOf(b.url) === hostOf(url)), 1);
  else if (list.length < MAX_BOOKMARKS) list.push({ name, url });
  saveSet(app.s.set);
  app.apply();
}

const btn = (text: string, cls = 'reset') => node('button', { type: 'button', className: cls, textContent: text });
let card: HTMLElement | null = null;

export function show(): void {
  if (card) return;
  const looks = node('div', { className: 'st-row' }), sites = node('div', { className: 'st-sites' }), note = node('p', { className: 'note', role: 'status' });
  for (const [v, label] of [['minimal', 'Minimal'], ['glass', 'Glass']] as const) {
    const b = btn(label, 'st-pick');
    b.dataset.v = v;
    b.addEventListener('click', () => setSettings({ theme: v }));
    looks.append(b);
  }
  for (const [name, url] of SITES) {
    const b = node('button', { type: 'button', className: 'st-site' }, [node('img', { src: faviconUrl(url, 32), alt: '', width: 16, height: 16 }), name]);
    b.dataset.u = url;
    b.addEventListener('click', () => toggle(name, url));
    sites.append(b);
  }
  const top = btn('Add your most visited');
  top.addEventListener('click', async () => {
    // Asked in the click itself, and given back after, unless a Most visited widget still needs it.
    if (!(await chrome.permissions.request({ permissions: ['topSites'] }).catch(() => false))) return;
    const got = await chrome.topSites.get().catch(() => []);
    let added = 0;
    for (const t of got) {
      if (items().length >= MAX_BOOKMARKS) break;
      if (!/^https?:\/\//.test(t.url) || has(t.url)) continue;
      items().push({ name: (t.title || hostOf(t.url)).slice(0, 24), url: t.url.slice(0, 2048) });
      added++;
    }
    saveSet(app.s.set);
    app.apply();
    note.textContent = added ? `Added ${added} site${added > 1 ? 's' : ''} you visit most.` : 'Chrome has no most visited sites yet.';
    const all = (await loadAll()) ?? {};
    if (!Object.entries(all).some(([k, v]) => k.startsWith('w_') && (v as { type?: string })?.type === 'top')) void chrome.permissions.remove({ permissions: ['topSites'] }).catch(() => {});
  });
  const name = node('input', { className: 'mini', type: 'text', maxLength: 24, placeholder: 'Your name (optional)', autocomplete: 'off', value: app.s.name });
  name.setAttribute('aria-label', 'Your name');
  name.addEventListener('input', () => setSettings({ name: name.value.replace(/\s+/g, ' ').trimStart().slice(0, 24) }));
  const done = btn('Done', 'reset st-done');
  done.addEventListener('click', finish);
  const step = (n: string, title: string, ...kids: HTMLElement[]) => node('div', { className: 'st-step' }, [node('h3', { textContent: `${n}. ${title}` }), ...kids]);
  card = node('section', { className: 'start surface' }, [
    node('h2', { id: 'stTitle', textContent: 'Welcome to Nex Tab' }),
    node('p', { className: 'note', textContent: 'Three quick choices. You can change any of them later in settings.' }),
    step('1', 'Pick a look', looks),
    step('2', 'Add sites you use', sites, node('div', { className: 'st-row' }, [top]), note),
    step('3', 'Your name for the greeting', name),
    node('div', { className: 'st-end' }, [done]),
  ]);
  card.setAttribute('aria-labelledby', 'stTitle');
  $('partBm').append(card);
  app.listeners.add(sync);
  sync();
}
function sync(): void {
  if (!card) return;
  $('bmEmpty').hidden = true;
  card.querySelectorAll<HTMLElement>('.st-pick').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === app.s.theme)));
  card.querySelectorAll<HTMLElement>('.st-site').forEach((b) => {
    const on = has(b.dataset.u!);
    b.setAttribute('aria-pressed', String(on));
    (b as HTMLButtonElement).disabled = !on && items().length >= MAX_BOOKMARKS;
  });
}
export function finish(): void {
  try {
    localStorage.setItem(DONE, '1');
  } catch {
    /* it may show again next time; nothing breaks */
  }
  app.listeners.delete(sync);
  card?.remove();
  card = null;
  app.apply();
}
