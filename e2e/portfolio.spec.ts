import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { content } from '../content/content';

const embed = 'https://ramiar-ch.github.io/ascii-grapher/?embed=1&theme=paper';

async function visit(page: Page): Promise<string[]> {
  const requests: string[] = [];
  await page.route('**/ascii-grapher/**', (route) => {
    requests.push(route.request().url());
    return route.fulfill({ path: 'e2e/fixtures/demo.html', contentType: 'text/html' });
  });
  // Let Vite redirect to its configured base instead of duplicating the Pages path.
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Run demo' }).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return requests;
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test('About opens on a watch-only animation with working playback controls', async ({ page }) => {
  await visit(page);
  const about = page.getByRole('region', { name: 'About' });
  await expect(about).toBeInViewport();
  await expect(about.getByRole('heading', { level: 1 })).toHaveText(content.name);
  await expect(about.getByText(content.bio[0]!, { exact: true })).toBeInViewport();
  await expect(about.locator('canvas')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.grapher-panel, .scene-menu, [role="application"], input, textarea, iframe')).toHaveCount(0);
  await expect(about.locator('figcaption')).toContainText('Travelling wave');
  await about.getByRole('button', { name: 'Pause animation' }).click();
  await about.getByRole('button', { name: 'Next animation' }).click();
  await expect(about.locator('figcaption')).toContainText('Drifting Lissajous');
  await about.getByRole('button', { name: 'Play animation' }).click();
  await expect(about.getByRole('button', { name: 'Pause animation' })).toBeVisible();
});

test('reduced motion opens on a still landing view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await visit(page);
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible();
  await expect(page.locator('.name-banner pre')).not.toBeEmpty();
  const canvas = page.locator('#about canvas');
  await expect(canvas).toHaveAttribute('width', /^[1-9]\d*$/);
  await expect(page).toHaveScreenshot('landing.png');
  const still = await canvas.evaluate(async (el: HTMLCanvasElement) => {
    const frame = el.toDataURL();
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return frame === el.toDataURL();
  });
  expect(still).toBe(true);
});

test('only Run demo requests the embed, which pauses offscreen and closes cleanly', async ({ page }) => {
  const requests = await visit(page);
  expect(requests).toEqual([]);
  const projects = page.getByRole('link', { name: 'Projects', exact: true });
  await projects.click();
  await expect(page).toHaveURL(/#projects$/);
  const card = page.getByRole('article', { name: 'ASCII Grapher' });
  await expect(card.locator('pre')).toBeInViewport();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(requests).toEqual([]);

  await card.getByRole('button', { name: 'Run demo' }).click();
  const frame = card.locator('iframe');
  await expect(frame).toBeVisible();
  await expect(frame).toHaveAttribute('src', embed);
  await expect(frame).toHaveAccessibleName(/ASCII Grapher/);
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
  expect(requests).toEqual([embed]);
  const demo = frame.contentFrame().locator('body');
  await expect(demo).toHaveAttribute('data-theme', 'paper');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(demo).toHaveAttribute('data-playback', 'paused');
  await projects.click();
  await expect(demo).toHaveAttribute('data-playback', 'playing');
  await card.getByRole('button', { name: 'Close demo' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(card.locator('pre')).toBeVisible();
});

test('Experience and Contact are shown after Projects, with Contact last', async ({ page }) => {
  await visit(page);
  const experience = page.getByRole('region', { name: 'Experience' });
  await experience.scrollIntoViewIfNeeded();
  await expect(experience.getByRole('heading', { name: content.experience[0]!.role })).toBeVisible();
  const contact = page.getByRole('region', { name: 'Contact' });
  await contact.scrollIntoViewIfNeeded();
  await expect(contact.getByRole('link', { name: 'github.com/ramiar-ch' })).toBeVisible();
  const order = await page.locator('main > section').evaluateAll((sections) => sections.map((s) => s.id));
  expect(order).toEqual(['about', 'projects', 'experience', 'writeups', 'contact']);
});

test('axe finds no violations on landing or with the demo running', async ({ page }) => {
  await visit(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('article', { name: 'ASCII Grapher' }).getByRole('button', { name: 'Run demo' }).click();
  await expect(page.locator('iframe')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
