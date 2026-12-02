// The 12 Nex-Theme presets. Each one comes in light and dark.
import type { Design } from './palette';

type Preset = Omit<Design, 'mode' | 'overrides'>;
const p = (name: string, seed: string, toolbar: Preset['toolbar'], frame: Preset['frame'], contrast: Preset['contrast'] = 'standard'): Preset => ({ name, seed, toolbar, frame, contrast });

export const PRESETS: Preset[] = [
  p('Ocean', '#1f6feb', 'tinted', 'flat'),
  p('Forest', '#2f8f5b', 'tinted', 'grain'),
  p('Sunset', '#e2603a', 'tinted', 'gradient'),
  p('Orchid', '#a14fd1', 'tinted', 'gradient'),
  p('Rose', '#d6457a', 'tinted', 'flat'),
  p('Sand', '#c49a4a', 'tinted', 'grain'),
  p('Midnight', '#4058c8', 'tinted', 'gradient'),
  p('Mint', '#2fb59a', 'tinted', 'flat'),
  p('Paper', '#9a7b4f', 'neutral', 'grain'),
  p('Graphite', '#6b7280', 'neutral', 'flat'),
  p('Terminal', '#3fb950', 'neutral', 'flat'),
  p('High Contrast', '#5b6470', 'neutral', 'flat', 'high'),
];
