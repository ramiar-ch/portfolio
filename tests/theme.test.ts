import { describe, expect, it } from 'vitest';
import { Grid } from '../src/core/grid';
import { styleColor, theme } from '../src/core/theme';
import { createPlaceholderScene } from '../src/scenes/placeholder';

describe('theme', () => {
  it('maps each style to its colour token', () => {
    expect(styleColor('fg')).toBe(theme.colors.foreground);
    expect(styleColor('grid')).toBe(theme.colors.grid);
    expect(styleColor('accent')).toBe(theme.colors.accent ?? theme.colors.foreground);
  });

  it('uses only ramp characters for curves', () => {
    expect(theme.ramp).toBe(' .:-=+*#%@');
  });
});

describe('placeholder scene', () => {
  it('draws its curve in the accent style and its label in the grid style', () => {
    const scene = createPlaceholderScene();
    scene.init();
    scene.update(0.5, 0.016);
    const grid = new Grid(80, 30);
    grid.cellAspect = 2;
    scene.draw(grid);
    const styles = new Set<string>();
    for (let y = 2; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) {
        const cell = grid.get(x, y);
        if (cell && cell.char !== ' ') {
          styles.add(cell.style);
          expect(theme.ramp).toContain(cell.char);
        }
      }
    }
    expect([...styles]).toEqual(['accent']);
    expect(grid.get(2, 1)?.style).toBe('grid');
  });
});
