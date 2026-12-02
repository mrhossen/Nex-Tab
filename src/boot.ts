// First-paint script. It runs synchronously, before the first frame, and only reads localStorage,
// so the page never flashes the wrong theme. chrome.storage.sync is the source of truth; the page
// refreshes this copy on every change.
import { cachedPhoto, cachedSettings, paintStage } from './core/paint';

const stage = document.getElementById('stage');
if (stage) {
  if (location.search.includes('studio')) stage.dataset.studio = '';
  paintStage(stage, cachedSettings(), cachedPhoto());
}
