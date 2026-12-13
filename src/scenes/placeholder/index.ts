import type { Grid } from '../../core/grid';
import { compile, type ExplicitCurve } from '../../math/compile';
import { formatError } from '../../math/lexer';
import { plotExplicit } from '../../math/plot';
import type { Scene } from '../scene';

const EXPRESSION = 'y = sin(x - t)';
const NARROW_COLUMNS = 100;

export function createPlaceholderScene(): Scene {
  let curve: ExplicitCurve | undefined;
  let time = 0;

  return {
    id: 'placeholder',
    title: EXPRESSION,
    init() {
      const result = compile(EXPRESSION);
      if (!result.ok) throw new Error(formatError(result.error));
      if (result.curve.form === 'explicit') curve = result.curve;
    },
    update(t) {
      time = t;
    },
    draw(grid: Grid) {
      if (!curve) return;
      const f = curve;
      const xHalf = grid.width < NARROW_COLUMNS ? Math.PI : 2 * Math.PI;
      const yHalf = (xHalf * grid.height * grid.cellAspect) / grid.width;
      plotExplicit(
        grid,
        (x) => f.y(x, time),
        { xMin: -xHalf, xMax: xHalf, yMin: -yHalf, yMax: yHalf },
        { style: 'accent' },
      );
      grid.text(2, 1, EXPRESSION.replace('-', '−'), 'grid');
    },
    dispose() {
      curve = undefined;
    },
  };
}
