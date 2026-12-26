// @ts-check
import { expect, test } from '@playwright/test';

/** @param {import('@playwright/test').Page} page */
const stats = (page) => page.evaluate(() => /** @type {any} */ (window).attractor.stats());

/** @param {import('@playwright/test').Page} page */
async function openFigure(page) {
  await page.goto('/projects?debug');
  const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  test.skip(!webgl, 'No WebGL 2 here: the figure is hidden, as intended');
  await expect(page.locator('.attractor')).toHaveClass(/is-ready/);
}

test('it draws for 20 seconds, then stops and survives a resize and a lost context', async ({ page }) => {
  test.setTimeout(90_000);
  /** @type {string[]} */
  const errors = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));

  await openFigure(page);
  const start = await stats(page);
  expect(start.running).toBe(true);
  expect(start.points).toBeGreaterThanOrEqual(100_000);
  await expect.poll(async () => (await stats(page)).running, { timeout: 60_000 }).toBe(false);
  expect((await stats(page)).points).toBe(6_000_000);

  const { pixels } = await stats(page);
  await page.setViewportSize({ width: 390, height: 800 });
  await expect.poll(async () => (await stats(page)).pixels, { timeout: 15_000 }).toBeLessThan(pixels);
  expect(await stats(page)).toMatchObject({ running: false, points: 6_000_000 });

  const figure = page.locator('.attractor-frame');
  const before = await figure.screenshot();
  await page.evaluate(async () => {
    const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector('.attractor'));
    const extension = /** @type {WEBGL_lose_context} */ (canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context'));
    const restored = new Promise((resolve) => canvas.addEventListener('webglcontextrestored', resolve, { once: true }));
    canvas.addEventListener('webglcontextlost', () => window.setTimeout(() => extension.restoreContext(), 100), { once: true });
    extension.loseContext();
    await restored;
  });
  await expect.poll(async () => (await figure.screenshot()).equals(before), { timeout: 15_000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('it continues from the same point after a pause off screen', async ({ page }) => {
  await openFigure(page);
  await page.addStyleTag({ content: '#content { padding-bottom: 3000px; }' });
  await page.evaluate(() => window.scrollTo(0, 2500));
  await expect.poll(async () => (await stats(page)).running).toBe(false);
  const { points } = await stats(page);
  await page.waitForTimeout(1000);
  expect((await stats(page)).points).toBe(points);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => (await stats(page)).points).toBeGreaterThan(points);
  expect((await stats(page)).points).toBeLessThan(6_000_000);
});

test('reduced motion shows the finished drawing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFigure(page);
  expect(await stats(page)).toMatchObject({ running: false, points: 2_000_000, total: 2_000_000 });
});
