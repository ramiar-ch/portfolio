import { createPlaceholderScene } from './placeholder';
import type { Scene } from './scene';

export const scenes: readonly (() => Scene)[] = [
  createPlaceholderScene,
];
