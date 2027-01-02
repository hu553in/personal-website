import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

const registryManifest = JSON.parse(
  readFileSync(path.join(process.cwd(), 'registry.json'), 'utf-8')
) as {
  items: {
    files: { path: string; type: string }[];
    name: string;
    type: string;
  }[];
};

for (const item of registryManifest.items) {
  test(`the production build serves every file of the installable ${item.name} registry item`, async ({
    request,
  }) => {
    const response = await request.get(`/r/${item.name}.json`);

    await expect(response).toBeOK();
    const payload = (await response.json()) as {
      files: { content: string; path: string; type: string }[];
      name: string;
      type: string;
    };

    expect(payload.name).toBe(item.name);
    expect(payload.type).toBe(item.type);
    expect(payload.files).toHaveLength(item.files.length);
    for (const expectedFile of item.files) {
      expect(payload.files).toContainEqual(
        expect.objectContaining({
          content: readFileSync(path.join(process.cwd(), expectedFile.path), 'utf-8'),
          path: expectedFile.path,
          type: expectedFile.type,
        })
      );
    }
  });
}

test('the registry page renders interactive tabs, ASCII controls, and character-limit tooltips', async ({
  page,
}) => {
  await page.goto('/registry');

  const asciiSection = page.locator('#ascii-media');
  await expect(asciiSection.getByRole('tab', { name: 'install' })).toHaveAttribute(
    'aria-selected',
    'true'
  );

  const adaptivePreset = asciiSection.getByRole('button', { name: 'adaptive' });
  const darkPreset = asciiSection.getByRole('button', { name: 'dark' });
  const asciiToggle = asciiSection.getByRole('button', { name: 'ASCII mode' });
  await expect(adaptivePreset).toHaveAttribute('aria-pressed', 'true');
  await expect(asciiToggle).toHaveAttribute('aria-pressed', 'true');

  await darkPreset.click();
  await expect(darkPreset).toHaveAttribute('aria-pressed', 'true');
  await expect(asciiToggle).toHaveAttribute('aria-pressed', 'true');

  await darkPreset.focus();
  await page.keyboard.press('ArrowRight');
  await expect(adaptivePreset).toBeFocused();
  await expect(adaptivePreset).toHaveCSS('outline-style', 'solid');

  await darkPreset.click();
  await expect(darkPreset).toHaveAttribute('aria-pressed', 'false');
  await expect(asciiToggle).toHaveAttribute('aria-pressed', 'false');

  await asciiSection.getByRole('tab', { name: 'use' }).click();
  await expect(asciiSection.locator('pre:visible')).toContainText('fullBackground="dark"');

  const limitSection = page.locator('#character-limit-indicator');
  const trigger = limitSection.getByRole('button', {
    name: /allowed characters/u,
  });
  await trigger.click();
  await expect(limitSection.getByRole('tooltip')).toContainText('allowed characters');
  await page.keyboard.press('Escape');
  await expect(limitSection.getByRole('tooltip')).toHaveCount(0);

  const bloodSection = page.locator('#blood-rain');
  const containedPreset = bloodSection.getByRole('button', { name: 'contained' });
  const viewportPreset = bloodSection.getByRole('button', { name: 'viewport' });

  await expect(containedPreset).toHaveAttribute('aria-pressed', 'true');
  await expect(bloodSection).toContainText('disabled under reduced motion');
  await expect(page.locator('canvas[data-slot="blood-rain"]')).toHaveCount(0);

  await viewportPreset.click();
  await expect(viewportPreset).toHaveAttribute('aria-pressed', 'true');
  await bloodSection.getByRole('tab', { name: 'use' }).click();
  await expect(bloodSection.locator('pre:visible')).toContainText('placement="viewport"');
});

test.describe('Blood rain preview with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('activates on hover, pins on click, and dismisses with Escape', async ({ page }) => {
    await page.goto('/registry');

    const bloodSection = page.locator('#blood-rain');
    const containedPreset = bloodSection.getByRole('button', { name: 'contained' });
    const viewportPreset = bloodSection.getByRole('button', { name: 'viewport' });
    const stage = bloodSection.getByRole('button', { name: 'Blood rain preview' });

    await containedPreset.scrollIntoViewIfNeeded();
    await expect(stage.getByText('hover me')).toBeVisible();
    await expect(stage.getByText('tap me')).toBeHidden();
    await expect(
      bloodSection.locator('canvas[data-slot="blood-rain"][data-blood-rain-placement="contained"]')
    ).toBeVisible();

    await viewportPreset.click();
    const viewportCanvas = page.locator(
      'body > canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]'
    );
    await expect(viewportCanvas).toHaveCount(0);

    await stage.hover();
    await expect(viewportCanvas).toBeVisible();

    await page.mouse.move(0, 0);
    await expect(viewportCanvas).toHaveCount(0);

    // Click pins the backdrop so it stays active after moving away, then Escape dismisses it.
    await stage.click();
    await expect(stage).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(0, 0);
    await expect(viewportCanvas).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(stage).toHaveAttribute('aria-pressed', 'false');
    await expect(viewportCanvas).toHaveCount(0);
  });
});

test.describe('Blood rain preview on touch devices', () => {
  test.use({ hasTouch: true, reducedMotion: 'no-preference' });

  test('shows tap prompt and toggles pouring on tap', async ({ page }) => {
    await page.setViewportSize({ height: 812, width: 375 });
    await page.goto('/registry');

    const bloodSection = page.locator('#blood-rain');
    const viewportPreset = bloodSection.getByRole('button', { name: 'viewport' });
    const stage = bloodSection.getByRole('button', { name: 'Blood rain preview' });

    await stage.scrollIntoViewIfNeeded();
    await expect(stage.getByText('tap me')).toBeVisible();
    await expect(stage.getByText('hover me')).toBeHidden();
    await expect(
      bloodSection.locator('canvas[data-slot="blood-rain"][data-blood-rain-placement="contained"]')
    ).toBeVisible();

    await viewportPreset.tap();
    const viewportCanvas = page.locator(
      'body > canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]'
    );
    await expect(viewportCanvas).toHaveCount(0);

    await stage.tap();
    await expect(stage).toHaveAttribute('aria-pressed', 'true');
    await expect(stage.getByText('tap to stop')).toBeVisible();
    await expect(viewportCanvas).toBeVisible();

    await stage.tap();
    await expect(stage).toHaveAttribute('aria-pressed', 'false');
    await expect(viewportCanvas).toHaveCount(0);
  });
});
