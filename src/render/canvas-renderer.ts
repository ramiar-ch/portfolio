import type { Grid } from '../core/grid';
import { styleColor, theme, type Style } from '../core/theme';
import { layoutGrid, type GridLayout, type Renderer } from './renderer';

const MEASURE_SIZE = 100;

export class CanvasRenderer implements Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private layout: GridLayout = layoutGrid(1, 1, 1, 0.6, theme.lineHeight);
  private dpr = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas is not available');
    this.ctx = ctx;
  }

  resize(cols: number): GridLayout {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);

    this.ctx.font = `${MEASURE_SIZE}px ${theme.fonts.canvas}`;
    const advance = this.ctx.measureText('M').width / MEASURE_SIZE || 0.6;
    this.layout = layoutGrid(width, height, cols, advance, theme.lineHeight);
    return this.layout;
  }

  draw(grid: Grid): void {
    const { ctx, layout } = this;
    const { cellWidth, cellHeight, offsetY } = layout;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = theme.colors.background;
    ctx.fillRect(0, 0, this.canvas.width / this.dpr, this.canvas.height / this.dpr);
    ctx.font = `${layout.fontSize}px ${theme.fonts.canvas}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let current: Style | undefined;
    const { chars, styles, width, height } = grid;
    for (let y = 0; y < height; y++) {
      const py = offsetY + (y + 0.55) * cellHeight;
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const char = chars[i];
        if (char === undefined || char === ' ') continue;
        const style = styles[i] ?? 'fg';
        if (style !== current) {
          ctx.fillStyle = styleColor(style);
          current = style;
        }
        ctx.fillText(char, (x + 0.5) * cellWidth, py);
      }
    }
  }
}
