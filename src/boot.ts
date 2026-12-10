// First-paint script. It runs synchronously, before the first frame, and only reads localStorage,
// so the page never flashes the wrong theme. chrome.storage.sync is the source of truth; the page
// refreshes this copy on every change.
import { inHours, SCHED_CACHE } from './core/pages';
import { cachedLib, cachedPotd, cachedPre, cachedSettings, loadCached, paintStage, photoFor, tabCount } from './core/paint';
import { readSettings } from './core/settings';

const stage = document.getElementById('stage');
// A page with a schedule opens by itself in its hours: its settings are cached with the schedule.
const hit = loadCached(SCHED_CACHE, (v) => (Array.isArray(v) ? v : [])).find((h) => Array.isArray(h) && inHours(h[0], h[1], h[2]));
const s = hit ? readSettings(hit[4]) : cachedSettings();
if (stage && hit) stage.dataset.sp = hit[3];
// Cover (for screen sharing) is kept on this computer only, and set before the first frame so nothing shows.
if (stage && localStorage.getItem('nx-cover')) stage.dataset.cover = '';
if (stage) paintStage(stage, s, photoFor(s, cachedLib(), cachedPotd(), tabCount(true), cachedPre()));
