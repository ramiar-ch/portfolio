import type { Scene } from '../scenes/scene';
import type { Grid } from './grid';

export type SceneFactory = () => Scene;

export class SceneRunner {
  index = -1;
  time = 0;
  playing = true;

  private current: Scene | undefined;
  private elapsed = 0;

  constructor(
    private readonly factories: readonly SceneFactory[],
    private readonly onChange: (scene: Scene, index: number) => void = () => {},
    private readonly rotationSeconds = Infinity,
  ) {}

  get scene(): Scene | undefined {
    return this.current;
  }

  select(index: number): boolean {
    const create = this.factories[index];
    if (!create) return false;
    this.current?.dispose();
    const scene = create();
    scene.init();
    this.current = scene;
    this.index = index;
    this.time = 0;
    this.elapsed = 0;
    this.playing = true;
    this.onChange(scene, index);
    return true;
  }

  next(): void {
    const paused = !this.playing;
    if (this.select((this.index + 1) % this.factories.length) && paused) this.still();
  }

  restart(): boolean {
    return this.select(this.index);
  }

  play(): void {
    this.playing = true;
  }

  pause(): void {
    this.playing = false;
  }

  toggle(): boolean {
    this.playing = !this.playing;
    return this.playing;
  }

  still(step = 1 / 30): void {
    const scene = this.current;
    if (!scene) return;
    const remaining = (scene.stillTime ?? 0) - this.time;
    const count = remaining > 0 && step > 0 ? Math.ceil(remaining / step) : 0;
    const dt = count > 0 ? remaining / count : 0;
    for (let i = 0; i < count; i++) {
      this.time += dt;
      scene.update(this.time, dt);
    }
    this.playing = false;
  }

  advance(dt: number): void {
    if (!this.current || !this.playing || !(dt >= 0)) return;
    // A reduced-motion still can start well into the simulation, but gets a full turn.
    this.elapsed += dt;
    if (this.elapsed >= this.rotationSeconds) {
      this.next();
      return;
    }
    const step = dt * Math.max(1, (this.current.duration ?? 0) / this.rotationSeconds);
    this.time += step;
    this.current.update(this.time, step);
  }

  draw(grid: Grid): void {
    this.current?.draw(grid);
  }
}
