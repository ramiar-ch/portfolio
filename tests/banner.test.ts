import { banner } from 'virtual:banner';
import { describe, expect, it } from 'vitest';
import { content } from '../content/content';
import { bannerVariants, drawBanner, placeBanner, type BannerArt, type CellRect } from '../src/content/banner';
import { Grid } from '../src/core/grid';

const width = (lines: readonly string[]): number => Math.max(...lines.map((line) => line.length));

describe('name banner', () => {
  const variants = bannerVariants(banner);

  it('is rendered from the name in content.ts, widest variant first', () => {
    expect(banner.name).toBe(content.name);
    expect(variants).toHaveLength(4);
    expect(variants[0]!.length).toBe(6);
    expect(variants[1]!.length).toBe(12);
    expect(variants[2]).toEqual(['Ramiar Chowdhury']);
    expect(variants[3]).toEqual(['Ramiar', 'Chowdhury']);
    const widths = variants.map(width);
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
    expect(variants[0]![1]).toContain('|  _ \\ __ _ _ __ ___ (_) __ _ _ __');
  });

  it('is plain ASCII with no trailing spaces and no blank first or last line', () => {
    for (const lines of variants) {
      expect(lines[0]!.trim()).not.toBe('');
      expect(lines[lines.length - 1]!.trim()).not.toBe('');
      for (const line of lines) {
        expect(line).toBe(line.trimEnd());
        expect(line).toMatch(/^[\x20-\x7e]*$/);
      }
    }
  });

  it('uses the full banner on a desktop grid, centred between the panels', () => {
    const obstacles: CellRect[] = [
      { left: 1.8, top: 0.6, right: 53.2, bottom: 20 },
      { left: 190.5, top: 0.6, right: 218.2, bottom: 2.1 },
    ];
    const placement = placeBanner(banner, 220, 69, obstacles)!;
    expect(placement.lines).toEqual(variants[0]);
    expect(placement.y).toBe(1);
    expect(placement.x).toBeGreaterThanOrEqual(55);
    expect(placement.x + width(placement.lines)).toBeLessThanOrEqual(189);
    const slack = 190 - 54 - width(placement.lines);
    expect(Math.abs(placement.x - 54 - slack / 2)).toBeLessThanOrEqual(1);
  });

  it('falls back to narrower variants as the grid narrows, down to the plain name on a phone', () => {
    expect(placeBanner(banner, 220, 69)!.lines).toEqual(variants[0]);
    expect(placeBanner(banner, 80, 50)!.lines).toEqual(variants[1]);
    expect(placeBanner(banner, 40, 43)!.lines).toEqual(variants[2]);
    expect(placeBanner(banner, 12, 43)!.lines).toEqual(variants[3]);
    expect(placeBanner(banner, 6, 43)).toBeUndefined();
    for (const cols of [220, 150, 100, 80, 60, 40]) {
      const placement = placeBanner(banner, cols, 40)!;
      expect(placement.x).toBeGreaterThanOrEqual(1);
      expect(placement.x + width(placement.lines)).toBeLessThanOrEqual(cols - 1);
    }
  });

  it('moves below an obstacle that leaves no room beside it, and gives up rather than sit mid-screen', () => {
    const bar: CellRect = { left: 0, top: 0, right: 40, bottom: 3 };
    expect(placeBanner(banner, 40, 43, [bar])).toMatchObject({ lines: variants[2], y: 4 });
    const tall: CellRect = { left: 0, top: 0, right: 40, bottom: 30 };
    expect(placeBanner(banner, 40, 43, [tall])).toBeUndefined();
    expect(placeBanner(banner, 40, 4)).toMatchObject({ lines: variants[2] });
    expect(placeBanner(banner, 40, 2)).toBeUndefined();
  });

  it('draws an opaque block so the scene does not show through the letters', () => {
    const art: BannerArt = { name: 'A B', variants: [['/\\ |_)', '', '~~']] };
    const grid = new Grid(12, 6);
    for (let y = 0; y < 6; y++) grid.text(0, y, '############', 'accent');
    const placement = placeBanner(art, 12, 6)!;
    expect(placement).toMatchObject({ x: 3, y: 1 });
    drawBanner(grid, placement);
    expect(grid.toString()).toBe(
      ['##        ##', '## /\\ |_) ##', '##        ##', '## ~~     ##', '##        ##', '############'].join('\n'),
    );
    expect(grid.get(3, 1)).toEqual({ char: '/', style: 'fg' });
    expect(grid.get(0, 0)).toEqual({ char: '#', style: 'accent' });
  });
});
