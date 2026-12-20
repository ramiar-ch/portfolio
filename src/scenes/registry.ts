import { presetScene } from './grapher';
import { sequencePeriod, type Preset } from './grapher/preset';
import { fourierSquarePreset } from './presets/fourier-square';
import { lissajous } from './presets/lissajous';
import { rose } from './presets/rose';
import { taylorSinPreset } from './presets/taylor-sin';
import { travellingWave } from './presets/travelling-wave';
import type { Scene } from './scene';
import { createEpicyclesScene } from './showcases/epicycles';
import { createGaltonScene } from './showcases/galton';
import { createLorenzScene } from './showcases/lorenz';

function presetAnimation(preset: Preset): () => Scene {
  const create = presetScene(preset);
  if (!preset.sequence) return create;
  const { sources, interval, hold } = preset.sequence;
  const duration = sequencePeriod(sources.length, interval, hold);
  return () => ({ ...create(), duration });
}

export const scenes: readonly (() => Scene)[] = [
  presetAnimation(travellingWave),
  presetAnimation(lissajous),
  presetAnimation(rose),
  presetAnimation(taylorSinPreset),
  presetAnimation(fourierSquarePreset),
  createEpicyclesScene,
  createLorenzScene,
  createGaltonScene,
];
