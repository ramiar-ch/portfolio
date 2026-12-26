// @ts-check
import { expect, test } from '@playwright/test';

test('LaTeX is rendered as MathML', async ({ page }) => {
  await page.goto('/mathematics');
  await expect(page.locator('.equation math')).toHaveCount(2);
  await expect(page.locator('#content')).not.toContainText('\\(');
});

test('the slider redraws the Fourier sum', async ({ page }) => {
  await page.goto('/mathematics');
  const curve = page.locator('.fourier-figure .sum');
  await expect(curve).toHaveAttribute('d', /^M/);
  const before = await curve.getAttribute('d');
  await page.getByRole('slider').fill('20');
  await expect(page.locator('.fourier-figure output')).toHaveText('20');
  expect(await curve.getAttribute('d')).not.toBe(before);
});

for (const width of [1280, 390, 320]) {
  test(`Mathematics does not overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/mathematics');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}
