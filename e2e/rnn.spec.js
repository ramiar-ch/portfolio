// @ts-check
import { expect, test } from '@playwright/test';

/** @param {import('@playwright/test').Page} page */
async function openFigure(page) {
  await page.goto('/writing?debug');
  const webgl = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  if (!webgl) await expect(page.locator('.rnn-figure')).toBeHidden();
  test.skip(!webgl, 'No WebGL 2 here: the figure is hidden, as intended');
  await expect(page.locator('.rnn-figure canvas')).toHaveClass(/is-ready/);
}

/** @param {import('@playwright/test').Page} page */
const stats = (page) => page.evaluate(() => /** @type {any} */ (window).attractor.stats());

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

test('it is first on the page, labelled, and has no button', async ({ page }) => {
  await openFigure(page);
  await expect(page.locator('#content > :first-child')).toHaveClass('rnn-figure');
  await expect(page.getByRole('img', { name: /attractor/ })).toBeVisible();
  await expect(page.locator('.rnn-figure button')).toHaveCount(0);
});

test('it builds up on load, keeps running, and does not rebuild after a resize', async ({ page }) => {
  await openFigure(page);
  expect((await stats(page)).building).toBe(true);
  await expect.poll(async () => (await stats(page)).building, { timeout: 15_000 }).toBe(false);
  expect((await stats(page)).running).toBe(true);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(300);
  expect(await stats(page)).toMatchObject({ building: false, running: true });
});

test('it has orange and purple ink', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFigure(page);
  const image = (await page.locator('.rnn-figure canvas').screenshot()).toString('base64');
  const { orange, purple } = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let orange = 0;
    let purple = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b] = pixels.subarray(i, i + 3);
      if (r > 220 && b < g && g < 220) orange++;
      if (b > g + 60 && r < 190) purple++;
    }
    return { orange, purple };
  }, image);
  expect(orange).toBeGreaterThan(500);
  expect(purple).toBeGreaterThan(500);
});

test('reduced motion shows a still image, filled in at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openFigure(page);
  expect(await stats(page)).toMatchObject({ building: false, running: false });
});

test('it stops off screen and resumes on return', async ({ page }) => {
  await openFigure(page);
  await page.addStyleTag({ content: '#content { padding-bottom: 3000px; }' });
  await page.evaluate(() => window.scrollTo(0, 2500));
  await expect.poll(async () => (await stats(page)).running).toBe(false);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => (await stats(page)).running).toBe(true);
});

test('it is hidden without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/writing');
  await expect(page.locator('.rnn-figure')).toBeHidden();
  await expect(page.locator('#content .post').first()).toBeVisible();
});

for (const width of [1280, 800, 390, 320]) {
  test(`it is square and fits the column at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openFigure(page);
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
