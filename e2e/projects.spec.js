// @ts-check
import { expect, test } from '@playwright/test';

test('it renders four cards with linked icon buttons', async ({ page }) => {
  await page.goto('/projects');
  const cards = page.locator('.projects li');
  await expect(cards).toHaveCount(4);
  await expect(cards.locator('.head b')).toHaveText(['CA-lamity', 'statarb-lab', 'lob-mm-sim', 'ASCII Grapher']);
  for (const link of await page.locator('.projects .meta a').all()) {
    await expect(link).toHaveAttribute('href', /^https:\/\//);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener');
    await expect(link).toHaveAttribute('aria-label', /.+/);
  }
});

for (const [width, columns] of [[1280, 2], [390, 1]]) {
  test(`the grid has ${columns} column(s) at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/projects');
    const boxes = await page.locator('.projects li').evaluateAll((items) =>
      items.map((item) => {
        const { left, top } = item.getBoundingClientRect();
        return { left, top };
      }),
    );
    const rows = new Set(boxes.map(({ top }) => Math.round(top)));
    expect(rows.size).toBe(columns === 2 ? 2 : 4);
    if (columns === 2) {
      expect(Math.round(boxes[0].top)).toBe(Math.round(boxes[1].top));
      expect(boxes[1].left).toBeGreaterThan(boxes[0].left);
    }
  });
}

test('hover plays the cover, leaving pauses it, re-hover resumes', async ({ page }) => {
  await page.route('**/static/projects/test.webm', (route) =>
    route.fulfill({ status: 200, contentType: 'video/webm', path: 'e2e/fixtures/cover.webm' }),
  );
  await page.goto('/projects');
  const card = page.locator('.projects li').first();
  const video = card.locator('video.cover');
  await video.evaluate((element) => {
    /** @type {HTMLVideoElement} */ (element).src = '/static/projects/test.webm';
  });

  const state = () =>
    video.evaluate((element) => {
      const media = /** @type {HTMLVideoElement} */ (element);
      return { paused: media.paused, time: media.currentTime };
    });
  await card.hover();
  await expect.poll(async () => (await state()).paused).toBe(false);
  const t1 = (await state()).time;
  await expect.poll(async () => (await state()).time).toBeGreaterThan(t1);

  await page.mouse.move(0, 0);
  await expect.poll(async () => (await state()).paused).toBe(true);
  const pausedAt = (await state()).time;
  await page.waitForTimeout(500);
  expect((await state()).time).toBe(pausedAt);

  await card.hover();
  await expect.poll(async () => (await state()).paused).toBe(false);
  await expect.poll(async () => (await state()).time).toBeGreaterThan(pausedAt);
});
