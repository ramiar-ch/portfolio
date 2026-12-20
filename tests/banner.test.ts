import { banner } from 'virtual:banner';
import { describe, expect, it } from 'vitest';
import { content } from '../content/content';
import { bannerVariants, fitBanner, stackWords, type BannerArt } from '../src/content/banner';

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

  it('centres each word independently without breaking the alignment of its rows', () => {
    expect(stackWords([['AA', ' A'], ['BBBBBB'], ['CCCCC']])).toEqual(['  AA', '   A', 'BBBBBB', 'CCCCC']);
    const stacked = variants[1]!;
    expect(stacked[1]!.indexOf('|')).toBe(11);
    expect(width(stacked.slice(0, 6)) + 10).toBe(width(stacked));
  });

  it('uses the widest complete banner that fits, independently of the animation grid', () => {
    expect(fitBanner(banner, 220)).toEqual(variants[0]);
    expect(fitBanner(banner, 80)).toEqual(variants[1]);
    expect(fitBanner(banner, 40)).toEqual(variants[2]);
    expect(fitBanner(banner, 12)).toEqual(variants[3]);
    expect(fitBanner(banner, 6)).toBeUndefined();
    for (const [i, lines] of variants.entries()) {
      expect(fitBanner(banner, width(lines))).toEqual(lines);
      expect(fitBanner(banner, width(lines) - 1)).toEqual(variants[i + 1]);
    }
  });

  it('keeps the desktop and phone layouts stable when switching back and forth', () => {
    for (const cols of [220, 150, 100, 80, 60, 40, 60, 100, 220]) {
      const lines = fitBanner(banner, cols)!;
      expect(width(lines)).toBeLessThanOrEqual(cols);
      expect(lines).toEqual(variants.find((variant) => width(variant) <= cols));
    }
  });

  it('preserves internal blank rows and the literal ASCII glyphs for the text layer', () => {
    const art: BannerArt = { name: 'A B', variants: [['/\\ |_)', '', '~~']] };
    expect(fitBanner(art, 12)?.join('\n')).toBe('/\\ |_)\n\n~~');
    expect(fitBanner(art, 5)).toEqual(['A B']);
    expect(fitBanner(art, 1)).toEqual(['A', 'B']);
    expect(fitBanner(art, 0)).toBeUndefined();
  });
});
