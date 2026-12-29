// @ts-check
import { expect, test } from '@playwright/test';

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} path
 */
async function openFigure(page, path) {
  await page.goto(`${path}?debug`);
  const figure = page.locator('.attractor-figure');
  await expect(figure).toHaveCount(1);
  const webgl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  });
  if (!webgl) await expect(figure).toBeHidden();
  test.skip(!webgl, 'No WebGL here: the figure is hidden, as intended');
  await expect(figure).toBeVisible();
  await expect(figure.locator('canvas')).toHaveClass(/is-ready/);
  return figure;
}

/** @param {import('@playwright/test').Page} page */
const isRunning = (page) => page.evaluate(() => /** @type {any} */ (window).attractor.stats().running);

test('only About, Experience and Questions have an attractor', async ({ page }) => {
  for (const path of ['/projects', '/writing', '/mathematics']) {
    await page.goto(path);
    await expect(page.locator('.attractor-figure')).toHaveCount(0);
  }
});

test('About is drawn in colour', async ({ page }) => {
  await openFigure(page, '/about');
  expect(await page.evaluate(() => /** @type {any} */ (window).attractor.stats().mode)).toBe('colour');
});

/** @param {import('@playwright/test').Page} page */
const isBuilding = (page) => page.evaluate(() => /** @type {any} */ (window).attractor.stats().building);

test('Experience builds up on load, but not after a resize', async ({ page }) => {
  await openFigure(page, '/experience');
  await expect.poll(() => isBuilding(page)).toBe(true);
  await expect.poll(() => isBuilding(page), { timeout: 15_000 }).toBe(false);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(300);
  expect(await isBuilding(page)).toBe(false);
});

test('Experience is filled in at once with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFigure(page, '/experience');
  expect(await isBuilding(page)).toBe(false);
});

for (const path of ['/', '/about', '/experience', '/questions']) {
  test.describe(path, () => {
    test('it is at the top of the column, animates and has no caption', async ({ page }) => {
      const figure = await openFigure(page, path);
      await expect(page.locator('#content > :first-child')).toHaveClass('attractor-figure');
      await expect(figure).toHaveText('');
      await expect(figure.locator('button, a')).toHaveCount(0);
      expect(await isRunning(page)).toBe(true);
    });

    test('reduced motion shows a still image', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openFigure(page, path);
      expect(await isRunning(page)).toBe(false);
    });

    test('the figure is hidden without WebGL', async ({ page }) => {
      await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
      });
      await page.goto(path);
      await expect(page.locator('.attractor-figure')).toBeHidden();
      await expect(page.locator('#content > p, #content > ul').first()).toBeVisible();
    });

    test('it stops off screen and resumes on return', async ({ page }) => {
      await openFigure(page, path);
      await page.addStyleTag({ content: '#content { padding-bottom: 3000px; }' });
      await page.evaluate(() => window.scrollTo(0, 2500));
      await expect.poll(() => isRunning(page)).toBe(false);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(() => isRunning(page)).toBe(true);
    });

    for (const width of [1280, 800, 390, 320]) {
      test(`it fills the text column at 16:9 when the page is ${width}px wide`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openFigure(page, path);
        const { frame, canvas, column, overflow } = await page.evaluate(() => {
          /** @param {string} selector */
          const rect = (selector) => {
            const { left, right, width, height } = /** @type {Element} */ (document.querySelector(selector)).getBoundingClientRect();
            return { left, right, width, height };
          };
          return {
            frame: rect('.attractor-frame'),
            canvas: rect('.attractor'),
            column: rect('#content > p, #content > ul'),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });
        expect(frame.left).toBeCloseTo(column.left, 0);
        expect(frame.right).toBeCloseTo(column.right, 0);
        expect(canvas.width / canvas.height).toBeCloseTo(16 / 9, 1);
        expect(canvas.width / frame.width).toBeCloseTo(1.25, 2);
        expect(canvas.left + canvas.width / 2).toBeCloseTo(frame.left + frame.width / 2, 0);
        expect(overflow).toBe(0);
      });
    }
  });
}
