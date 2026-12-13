import { createGrapherScene, presetScene } from './grapher';
import { fourierSquarePreset } from './presets/fourier-square';
import { lissajous } from './presets/lissajous';
import { rose } from './presets/rose';
import { taylorSinPreset } from './presets/taylor-sin';
import { travellingWave } from './presets/travelling-wave';
import type { Scene } from './scene';
import { createEpicyclesScene } from './showcases/epicycles';
import { createGaltonScene } from './showcases/galton';
import { createLorenzScene } from './showcases/lorenz';

export const scenes: readonly (() => Scene)[] = [
  createGrapherScene,
  presetScene(travellingWave),
  presetScene(lissajous),
  presetScene(rose),
  presetScene(taylorSinPreset),
  presetScene(fourierSquarePreset),
  createEpicyclesScene,
  createLorenzScene,
  createGaltonScene,
];
