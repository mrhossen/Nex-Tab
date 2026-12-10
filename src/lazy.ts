// The parts of the page that load only when first used. Each loads once.
const lazy = <T>(load: () => Promise<T>): (() => Promise<T>) => {
  let p: Promise<T> | null = null;
  return () => (p ??= load());
};
export const loadPanel = lazy(() => import('./ui/panel'));
export const loadEditor = lazy(() => import('./ui/editor'));
export const loadPhoto = lazy(() => import('./ui/photo'));
export const loadWallpaper = lazy(() => import('./ui/wallpaper'));
export const loadTheme = lazy(() => import('./ui/theme'));
export const loadWidgets = lazy(() => import('./widgets/widgets'));
export const loadDock = lazy(() => import('./dock/dock'));
export const loadArrange = lazy(() => import('./layout/arrange'));
export const loadPages = lazy(() => import('./pages/pages'));
export const loadBrowse = lazy(() => import('./photos/browse'));
export const loadSuggest = lazy(() => import('./core/suggest'));
export const loadStart = lazy(() => import('./ui/start'));
export const loadSites = lazy(() => import('./sites/sitepick'));
export const loadFolder = lazy(() => import('./folders/folder'));
export const loadKeys = lazy(() => import('./ui/keys'));
export const loadMenu = lazy(() => import('./ui/menu'));
export const loadLooks = lazy(() => import('./ui/looks-ui'));
export const loadPrivacy = lazy(() => import('./ui/privacy'));
export const loadImport = lazy(() => import('./ui/import'));
