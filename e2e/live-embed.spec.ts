import { expect, test } from '@playwright/test';
import { projects } from '../content/projects';

test('the hosted grapher signals readiness and renders its controls', { tag: '@live' }, async ({ page }) => {
  await page.goto('/');
  const response = page.waitForResponse((res) => res.url().startsWith(projects[0]!.demo!.src));
  const card = page.getByRole('article', { name: 'ASCII Grapher' });
  await card.getByRole('button', { name: 'Run demo' }).click();
  expect((await response).ok()).toBe(true);
  const frame = card.locator('iframe');
  await expect(frame).toBeVisible({ timeout: 9000 });
  await expect(frame.contentFrame().locator('canvas')).toBeVisible();
  await expect(frame.contentFrame().getByRole('textbox', { name: 'Expression' })).toBeVisible();
});
