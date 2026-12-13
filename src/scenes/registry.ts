import { createGrapherScene } from './grapher';
import type { Scene } from './scene';

export const scenes: readonly (() => Scene)[] = [
  createGrapherScene,
];
