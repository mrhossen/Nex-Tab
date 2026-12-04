// The page icons, drawn in the same line style as the settings tab icons. Loads only when Marks is set to Icons.
const D: Record<string, string> = {
  home: '<path d="M3 8.5 9 3.5l6 5V15H3z"/><path d="M7.5 15v-4h3v4"/>',
  work: '<rect x="2.5" y="5.5" width="13" height="9.5" rx="2"/><path d="M6.5 5.5V4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.5M2.5 9.5h13"/>',
  focus: '<circle cx="9" cy="9" r="6.5"/><circle cx="9" cy="9" r="3"/><path d="M9 9h.01"/>',
  reading: '<path d="M9 4.5C7.5 3.3 5.3 3 2.5 3.2v10.5c2.8-.2 5 .1 6.5 1.3 1.5-1.2 3.7-1.5 6.5-1.3V3.2C12.7 3 10.5 3.3 9 4.5zM9 4.5V15"/>',
  code: '<path d="m6 5-4 4 4 4M12 5l4 4-4 4M10.5 3.5l-3 11"/>',
  music: '<path d="M7 13.5V3.5l8-1.5v10"/><circle cx="5" cy="13.5" r="2"/><circle cx="13" cy="12" r="2"/>',
  shopping: '<path d="M2 3h2l1.8 8.5h8.2L15.5 6H4.7"/><circle cx="7" cy="14.5" r="1"/><circle cx="13" cy="14.5" r="1"/>',
  star: '<path d="m9 2.5 2 4.2 4.6.6-3.4 3.2.9 4.5L9 12.8 4.9 15l.9-4.5-3.4-3.2 4.6-.6z"/>',
  heart: '<path d="M9 15S2.5 11.2 2.5 6.7A3.3 3.3 0 0 1 9 5a3.3 3.3 0 0 1 6.5 1.7C15.5 11.2 9 15 9 15z"/>',
  travel: '<circle cx="9" cy="9" r="6.5"/><path d="M2.5 9h13M9 2.5c1.8 1.8 2.7 4 2.7 6.5S10.8 13.7 9 15.5C7.2 13.7 6.3 11.5 6.3 9S7.2 4.3 9 2.5z"/>',
  photos: '<path d="M2.5 6.5A1.5 1.5 0 0 1 4 5h2l1.2-2h3.6L12 5h2a1.5 1.5 0 0 1 1.5 1.5V13a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 13z"/><circle cx="9" cy="9.5" r="2.5"/>',
  games: '<rect x="2" y="5.5" width="14" height="8" rx="4"/><path d="M5.5 9.5h3M7 8v3M11.5 9h.01M13 10.5h.01"/>',
  money: '<path d="M3 15V3M3 15h12M6.5 12V8.5M10 12V5.5M13.5 12V9.5"/>',
  coffee: '<path d="M3 7h9.5v4a4 4 0 0 1-4 4h-1.5a4 4 0 0 1-4-4zM12.5 8h1a2 2 0 0 1 0 4h-1M6 2.5v2M9 2.5v2"/>',
  nature: '<path d="M3.5 14.5C3.5 7.5 7.5 3.5 15 3.5c0 7.5-4 11-11 11zM3.5 14.5 10 8"/>',
  mail: '<rect x="2.5" y="4" width="13" height="10" rx="2"/><path d="m3 5 6 5 6-5"/>',
};
export const icon = (name: string): string =>
  `<svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[name] ?? D.star}</svg>`;
