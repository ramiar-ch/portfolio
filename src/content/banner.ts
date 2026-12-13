import type { Grid } from '../core/grid';

export interface BannerArt {
  name: string;
  variants: readonly (readonly string[])[];
}

export interface CellRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface BannerPlacement {
  lines: readonly string[];
  x: number;
  y: number;
}

const MARGIN = 1;
const MAX_TOP_FRACTION = 0.3;

function widthOf(lines: readonly string[]): number {
  return lines.reduce((width, line) => Math.max(width, [...line].length), 0);
}

export function bannerVariants(art: BannerArt): string[][] {
  const words = art.name.split(/\s+/).filter((word) => word !== '');
  const candidates = [...art.variants, [words.join(' ')], words]
    .map((lines) => lines.map((line) => line.trimEnd()).filter((line, i, all) => line !== '' || (i > 0 && i < all.length - 1)))
    .filter((lines) => lines.length > 0);
  return candidates.filter((lines, i) => candidates.findIndex((other) => other.join('\n') === lines.join('\n')) === i);
}

function widestGap(width: number, top: number, bottom: number, obstacles: readonly CellRect[]): [number, number] {
  const blocked = obstacles
    .filter((rect) => rect.top < bottom && rect.bottom > top && rect.right > 0 && rect.left < width)
    .map((rect): [number, number] => [Math.max(0, Math.floor(rect.left)), Math.min(width, Math.ceil(rect.right))])
    .sort((a, b) => a[0] - b[0]);
  let best: [number, number] = [0, 0];
  let cursor = 0;
  for (const [from, to] of [...blocked, [width, width] as [number, number]]) {
    if (from - cursor > best[1] - best[0]) best = [cursor, from];
    cursor = Math.max(cursor, to);
  }
  return best;
}

export function placeBanner(
  art: BannerArt,
  width: number,
  height: number,
  obstacles: readonly CellRect[] = [],
): BannerPlacement | undefined {
  const tops = [MARGIN, ...obstacles.map((rect) => Math.ceil(rect.bottom) + MARGIN)]
    .filter((top, i, all) => all.indexOf(top) === i)
    .sort((a, b) => a - b);
  for (const lines of bannerVariants(art)) {
    const needed = widthOf(lines) + 2 * MARGIN;
    for (const top of tops) {
      if (top > height * MAX_TOP_FRACTION || top + lines.length + MARGIN > height) continue;
      const [from, to] = widestGap(width, top - MARGIN, top + lines.length + MARGIN, obstacles);
      if (to - from >= needed) return { lines, x: from + Math.floor((to - from - needed) / 2) + MARGIN, y: top };
    }
  }
  return undefined;
}

export function drawBanner(grid: Grid, { lines, x, y }: BannerPlacement): void {
  const width = widthOf(lines);
  for (let row = -MARGIN; row < lines.length + MARGIN; row++) {
    const chars = [...(lines[row] ?? '')];
    for (let col = -MARGIN; col < width + MARGIN; col++) grid.set(x + col, y + row, chars[col] ?? ' ', 'fg');
  }
}
