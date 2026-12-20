import type { Grid } from '../core/grid';

export interface Scene {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  /** Seconds of simulation to fit into a turn when rotating through scenes. */
  readonly duration?: number;
  readonly stillTime?: number;
  init(): void;
  update(t: number, dt: number): void;
  draw(grid: Grid): void;
  dispose(): void;
}
