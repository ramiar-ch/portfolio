import type { View } from '../../math/view';
import type { GrapherState } from './state';

export interface PresetExpression {
  readonly source: string;
  readonly range?: readonly [number, number];
}

export interface PresetSlider {
  readonly name: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly animate?: boolean;
}

export interface PresetSequence {
  readonly sources: readonly string[];
  readonly labels?: readonly string[];
  readonly interval: number;
  readonly hold: number;
  readonly range?: readonly [number, number];
}

export interface Preset {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly still?: number;
  readonly expressions: readonly PresetExpression[];
  readonly sliders?: readonly PresetSlider[];
  readonly view?: View;
  readonly sequence?: PresetSequence;
}

export function sequencePeriod(count: number, interval: number, hold: number): number {
  return count <= 1 ? 0 : (2 * count - 3) * interval + hold;
}

export function sequenceStep(count: number, interval: number, hold: number, t: number): number {
  const period = sequencePeriod(count, interval, hold);
  if (!(period > 0) || !(interval > 0) || !Number.isFinite(t)) return 0;
  const up = (count - 1) * interval;
  const u = ((t % period) + period) % period;
  if (u < up) return Math.min(count - 2, Math.floor(u / interval));
  if (u < up + hold) return count - 1;
  return Math.max(1, count - 2 - Math.floor((u - up - hold) / interval));
}

export class SequencePlayer {
  step = 0;

  constructor(
    private readonly state: GrapherState,
    readonly id: number,
    private readonly sequence: PresetSequence,
  ) {}

  get label(): string | undefined {
    return this.sequence.labels?.[this.step];
  }

  advance(t: number): boolean {
    const { sources, interval, hold } = this.sequence;
    const expression = this.state.expressions.find((candidate) => candidate.id === this.id);
    if (!expression || expression.source !== sources[this.step]) return false;
    const step = sequenceStep(sources.length, interval, hold, t);
    const source = sources[step];
    if (step !== this.step && source !== undefined) {
      this.state.setSource(this.id, source);
      this.step = step;
    }
    return true;
  }
}

export function applyPreset(state: GrapherState, preset: Preset): SequencePlayer | undefined {
  const add = (source: string, range?: readonly [number, number]): number => {
    const { id } = state.add(source);
    if (range) state.setRange(id, range[0], range[1]);
    return id;
  };
  for (const { source, range } of preset.expressions) add(source, range);
  const { sequence } = preset;
  const first = sequence?.sources[0];
  let player: SequencePlayer | undefined;
  if (sequence && first !== undefined) {
    const id = add(first, sequence.range);
    state.select(id);
    player = new SequencePlayer(state, id, sequence);
  }
  for (const { name, ...patch } of preset.sliders ?? []) state.setSlider(name, patch);
  return player;
}
