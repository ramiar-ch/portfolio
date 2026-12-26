// @ts-check
import { expect, test } from '@playwright/test';

/** @param {import('@playwright/test').Page} page */
const pointsDrawn = async (page) => Number(await page.locator('.rnn-figure canvas').getAttribute('data-points'));

/** @param {import('@playwright/test').Page} page */
async function expectSteady(page) {
  await page.waitForTimeout(100);
  const before = await pointsDrawn(page);
  await page.waitForTimeout(400);
  expect(await pointsDrawn(page)).toBe(before);
  return before;
}

/** @param {import('@playwright/test').Page} page */
async function expectRising(page) {
  const before = await pointsDrawn(page);
  await expect.poll(() => pointsDrawn(page)).toBeGreaterThan(before);
}

/** @type {string[]} */
let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

test('Pause stops the count and Play resumes it, by keyboard', async ({ page }) => {
  await page.goto('/writing');
  await expect(page.getByRole('img', { name: /attractor/ })).toBeVisible();
  await expectRising(page);
  await page.getByRole('button', { name: 'Pause' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Play' })).toBeFocused();
  const paused = await expectSteady(page);
  await page.keyboard.press('Space');
  await expect.poll(() => pointsDrawn(page)).toBeGreaterThan(paused);
});

test('reduced motion shows a still image with a Play button', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/writing');
  await expect.poll(() => pointsDrawn(page)).toBe(2_000_000);
  await expectSteady(page);
  await page.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => pointsDrawn(page)).toBeLessThan(2_000_000);
  await expectRising(page);
});

test('it pauses off screen and carries on from the same point', async ({ page }) => {
  await page.goto('/writing');
  await page.addStyleTag({ content: '#content { padding-bottom: 3000px; }' });
  await expectRising(page);
  await page.evaluate(() => window.scrollTo(0, 2500));
  const paused = await expectSteady(page);
  expect(paused).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => pointsDrawn(page)).toBeGreaterThan(paused);
});

test('a new width restarts it, a new height does not', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/writing');
  await expect.poll(() => pointsDrawn(page), { timeout: 15_000 }).toBeGreaterThan(400_000);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.waitForTimeout(200);
  expect(await pointsDrawn(page)).toBeGreaterThan(400_000);
  await page.setViewportSize({ width: 340, height: 700 });
  await expect.poll(() => pointsDrawn(page), { intervals: [50] }).toBeLessThan(400_000);
  await expectRising(page);
});

test('resizing while paused redraws the same points and stays paused', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/writing');
  await expectRising(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  const paused = await expectSteady(page);
  await page.setViewportSize({ width: 340, height: 800 });
  await expect(page.locator('.rnn-figure canvas')).toHaveJSProperty('width', await page.locator('.rnn-figure canvas').evaluate((canvas) => canvas.clientWidth));
  expect(await expectSteady(page)).toBe(paused);
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('it stops for good at 20 million points and offers a replay', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/writing');
  await expect.poll(() => pointsDrawn(page), { timeout: 75_000 }).toBe(20_000_000);
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible();
  const frames = await page.evaluate(async () => {
    let count = 0;
    const original = window.requestAnimationFrame;
    window.requestAnimationFrame = (callback) => {
      count++;
      return original.call(window, callback);
    };
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    return count;
  });
  expect(frames).toBe(0);
  await page.getByRole('button', { name: 'Replay' }).click();
  await expect.poll(() => pointsDrawn(page)).toBeLessThan(20_000_000);
});

for (const width of [1280, 800, 390, 320]) {
  test(`it is square and fits the column at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/writing');
    const { box, column, overflow } = await page.evaluate(() => ({
      box: /** @type {Element} */ (document.querySelector('.rnn-figure canvas')).getBoundingClientRect().toJSON(),
      column: /** @type {Element} */ (document.querySelector('#content .post')).getBoundingClientRect().toJSON(),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(box.width).toBeCloseTo(Math.min(column.width, 416), 0);
    expect(box.height).toBeCloseTo(box.width, 1);
    expect(box.left).toBeCloseTo(column.left, 0);
    expect(overflow).toBe(0);
  });
}
