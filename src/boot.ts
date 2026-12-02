// First-paint script. It runs synchronously, before the first frame, and only reads localStorage,
// so the page never flashes the wrong theme. chrome.storage.sync is the source of truth; the page
// refreshes this copy on every change.
import { cachedLib, cachedPotd, cachedPre, cachedSettings, paintStage, photoFor, tabCount } from './core/paint';

const stage = document.getElementById('stage');
const s = cachedSettings();
if (stage) paintStage(stage, s, photoFor(s, cachedLib(), cachedPotd(), tabCount(true), cachedPre()));
