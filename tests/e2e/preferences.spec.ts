import { expect, test } from '@playwright/test';

test.use({ colorScheme: 'light' });

test('the saved theme applies before hydration', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.route(/\.js(?:\?|$)/u, route => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(14, 14, 17)');
});

test('theme and sound follow changes in another tab without intercepting text input', async ({
  context,
  page,
}) => {
  await page.goto('/open-graph-image');
  const other = await context.newPage();
  await other.goto('/');
  await expect(page.locator('meta[name="theme-color"]').last()).toHaveAttribute(
    'content',
    '#fffdfa'
  );
  await expect(other.locator('meta[name="theme-color"]').last()).toHaveAttribute(
    'content',
    '#fffdfa'
  );
  const root = page.locator('html');
  const sound = page.getByRole('button', { name: 'interface sounds' });
  await expect(root).toHaveCSS('background-color', 'rgb(255, 253, 250)');
  await other.getByRole('button', { name: 'toggle theme' }).click();
  await expect(root).toHaveCSS('background-color', 'rgb(14, 14, 17)');
  await other.getByRole('button', { name: 'interface sounds' }).click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  const title = page.getByRole('textbox', { name: 'title' });
  await title.fill('');
  await title.press('d');
  await expect(title).toHaveValue('d');
  await expect(root).toHaveCSS('background-color', 'rgb(14, 14, 17)');
  await title.blur();
  await page.keyboard.press('d');
  await expect(root).toHaveCSS('background-color', 'rgb(255, 253, 250)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root).toHaveCSS('background-color', 'rgb(14, 14, 17)');
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute(
    'content',
    '#0e0e11'
  );
});

test('reduced motion disables color transitions on theme switches', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  // Wait for ThemeToggle's hydration effect to sync both media theme-color meta tags to light.
  await expect(page.locator('meta[name="theme-color"]').last()).toHaveAttribute(
    'content',
    '#fffdfa'
  );
  await page.evaluate(() => {
    document.documentElement.dataset['transitionRuns'] = '';
    document.addEventListener(
      'transitionrun',
      event => {
        const current = document.documentElement.dataset['transitionRuns'];
        document.documentElement.dataset['transitionRuns'] = current
          ? `${current},${event.propertyName}`
          : event.propertyName;
      },
      { capture: true }
    );
  });
  await page.getByRole('button', { name: 'toggle theme' }).click();
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(14, 14, 17)');
  await page.evaluate(
    () =>
      // Wait two frames so any synchronous or next-frame CSS transitionrun events flush.
      new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
  const transitionRuns = await page.evaluate(
    () => document.documentElement.dataset['transitionRuns'] ?? ''
  );
  expect(transitionRuns).toBe('');
});
