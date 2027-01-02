import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

const mobilePanel = (page: Page) => page.getByRole('dialog', { name: 'page sections' });
const toggle = (page: Page, { includeHidden = false } = {}) =>
  page.getByRole('button', { includeHidden, name: /on this page/u });
const visibleNavigation = (page: Page) =>
  page.getByRole('navigation', { name: 'page sections' }).filter({ visible: true });
const tabToLink = (page: Page, browserName: string) =>
  page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
const waitForNavigationHydration = async (page: Page) => {
  const initialTop = await page.evaluate(() => window.scrollY);
  // Wait for the scrollspy to respond before interacting with the page.
  await page.evaluate(() =>
    scrollTo({
      behavior: 'instant',
      top: document.documentElement.scrollHeight,
    })
  );
  await expect(toggle(page)).not.toHaveText('on this page');
  await page.evaluate(top => scrollTo({ behavior: 'instant', top }), initialTop);
  if (initialTop === 0) {
    await expect(toggle(page)).toHaveText('on this page');
  }
};
const defaultMobileViewport = { height: 660, width: 390 };
const openPage = async (page: Page, path = '/', viewport = defaultMobileViewport) => {
  await page.setViewportSize(viewport);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  await waitForNavigationHydration(page);
};
const expectInsideViewport = async (locator: Locator) => {
  await expect(locator).toBeInViewport({ ratio: 1 });
  const bounds = await locator.boundingBox();
  if (!bounds) {
    throw new Error('Navigation element has no bounds');
  }
  const height = await locator.page().evaluate(() => window.innerHeight);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(height + 1);
};

test('the upward disclosure centers its trigger between the separators', async ({ page }) => {
  await openPage(page);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await toggle(page).click();
  await expect(mobilePanel(page)).toHaveCSS('border-top-width', '1px');
  await expect(mobilePanel(page)).toHaveCSS('border-bottom-width', '0px');
  await expect(toggle(page).locator('xpath=ancestor::nav')).toHaveCSS('border-top-width', '1px');
  await expect(toggle(page).locator('xpath=ancestor::nav')).toHaveCSS('border-bottom-width', '1px');
  await expect
    .poll(async () => {
      const panel = await mobilePanel(page).boundingBox();
      const navigation = await visibleNavigation(page).boundingBox();
      return panel && navigation ? panel.y + panel.height - navigation.y : Infinity;
    })
    .toBeLessThanOrEqual(1);
  await expect
    .poll(async () => {
      const panel = await mobilePanel(page).boundingBox();
      const row = await toggle(page).boundingBox();
      const navigation = await visibleNavigation(page).boundingBox();
      if (!panel || !row || !navigation) {
        return Infinity;
      }
      return Math.abs(
        row.y + row.height / 2 - (panel.y + panel.height + navigation.y + navigation.height - 1) / 2
      );
    })
    .toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
});

test('Tab continues from the paragraph the reader clicked', async ({ browserName, page }) => {
  await openPage(page);
  await page.setViewportSize({ height: 950, width: 1440 });
  await page.locator('#about p').last().click();
  await tabToLink(page, browserName);
  await expect(page.getByRole('link', { name: 'résumé pdf' })).toBeFocused();

  await visibleNavigation(page).getByRole('link', { exact: true, name: 'connect' }).click();
  await visibleNavigation(page).getByRole('button', { name: 'back to top' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator('main')).toBeFocused();
  await page.locator('#about p').last().click();
  await tabToLink(page, browserName);
  await expect(page.getByRole('link', { name: 'résumé pdf' })).toBeFocused();
});

for (const path of ['/', '/registry']) {
  test(`the downward disclosure centers back to top on ${path}`, async ({ page }) => {
    await openPage(page, path);
    await page.evaluate(() => scrollTo({ behavior: 'instant', top: 1600 }));
    await expect(toggle(page)).not.toHaveText('on this page');
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await toggle(page).click();
    await expect(mobilePanel(page)).toHaveCSS('border-top-width', '0px');
    await expect(mobilePanel(page)).toHaveCSS('border-bottom-width', '1px');
    const back = mobilePanel(page).getByRole('button', { name: 'back to top' });
    await expect(back).toBeVisible();
    await expect
      .poll(async () => {
        const panel = await mobilePanel(page).boundingBox();
        const navigation = await visibleNavigation(page).boundingBox();
        return panel && navigation ? panel.y - navigation.y - navigation.height : -Infinity;
      })
      .toBeGreaterThanOrEqual(-1);
    const spacing = await back.evaluate(button => {
      const row = button.getBoundingClientRect();
      const footer = button.parentElement;
      const panel = footer?.parentElement;
      if (!footer || !panel) {
        throw new Error('back to top has no panel');
      }
      return {
        above: row.top - footer.getBoundingClientRect().top - footer.clientTop,
        below:
          panel.getBoundingClientRect().bottom -
          (panel.offsetHeight - panel.clientHeight - panel.clientTop) -
          row.bottom,
      };
    });
    expect(Math.abs(spacing.above - spacing.below)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  });
}

for (const path of ['/', '/registry']) {
  test(`desktop navigation remains usable in a short viewport on ${path}`, async ({
    browserName,
    page,
  }) => {
    await openPage(page, path);
    await page.setViewportSize({ height: 250, width: 1440 });
    await page.evaluate(() =>
      scrollTo({
        behavior: 'instant',
        top: document.documentElement.scrollHeight,
      })
    );
    const navigation = visibleNavigation(page);
    const active = navigation.locator('[aria-current="location"]');
    await expect(active).toHaveCount(1);
    await expectInsideViewport(active);
    const back = navigation.getByRole('button', { name: 'back to top' });
    await expectInsideViewport(back);
    await active.click();
    await expectInsideViewport(active);
    await back.press('Enter');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expectInsideViewport(navigation.getByRole('link').first());
    await tabToLink(page, browserName);
    await expect(page.locator('main :is(header, nav) :focus')).toBeVisible();
  });
}

for (const height of [660, 500]) {
  test(`mobile navigation reaches its last item and back to top at 390×${height}`, async ({
    browserName,
    page,
  }) => {
    await openPage(page);
    await page.setViewportSize({ height, width: 390 });
    await toggle(page).click();
    const last = mobilePanel(page).getByRole('link', { name: 'connect' });
    await expectInsideViewport(mobilePanel(page));
    await mobilePanel(page)
      .locator('ul')
      .evaluate(list => {
        list.scrollTop = list.scrollHeight;
      });
    await expectInsideViewport(last);
    await expectInsideViewport(mobilePanel(page));
    await last.click();
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle(page)).toContainText('connect');
    await expect(page.locator('#connect > h2')).toBeFocused();
    await toggle(page).click();
    await expect(mobilePanel(page).locator('[aria-current="location"]')).toBeInViewport({
      ratio: 1,
    });
    await toggle(page).press('Tab');
    const first = mobilePanel(page).getByRole('link').first();
    await expect(first).toBeFocused();
    await expectInsideViewport(first);
    const back = mobilePanel(page).getByRole('button', { name: 'back to top' });
    await expectInsideViewport(back);
    await back.click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    if (height === 660) {
      await expect(toggle(page)).toBeFocused();
      await expectInsideViewport(toggle(page));
    } else {
      await expect(page.locator('main')).toBeFocused();
      await tabToLink(page, browserName);
      await expect(page.getByRole('button', { name: /ASCII mode/u })).toBeFocused();
    }
  });
}

test('registry mobile menu supports keyboard dismissal and responsive closing', async ({
  page,
}) => {
  await openPage(page, '/registry');
  await toggle(page).click();
  await expect(mobilePanel(page).getByRole('link')).toHaveCount(5);
  await mobilePanel(page).getByRole('link').first().focus();
  await page.keyboard.press('Escape');
  await expect(toggle(page)).toBeFocused();
  await expect(mobilePanel(page)).toHaveCount(0);
  await toggle(page).click();
  await page.setViewportSize({ height: 1000, width: 1440 });
  await expect(toggle(page, { includeHidden: true })).toHaveAttribute('aria-expanded', 'false');
  await page.setViewportSize({ height: 660, width: 390 });
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(mobilePanel(page)).toHaveCount(0);
});

test('resizing across the sidebar breakpoint preserves navigation focus', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1080 });
  await page.goto('/#projects');
  await page.evaluate(() => document.fonts.ready);
  await waitForNavigationHydration(page);

  await toggle(page).click();
  await mobilePanel(page).getByRole('link', { exact: true, name: 'work' }).focus();
  await page.setViewportSize({ height: 720, width: 1120 });
  await expect(mobilePanel(page)).toHaveCount(0);
  await expect(
    visibleNavigation(page).getByRole('link', { exact: true, name: 'work' })
  ).toBeFocused();

  await visibleNavigation(page).getByRole('link', { exact: true, name: 'projects' }).focus();
  await page.setViewportSize({ height: 720, width: 1080 });
  await expect(toggle(page)).toBeFocused();
  await expectInsideViewport(toggle(page));

  await page.setViewportSize({ height: 720, width: 1120 });
  await expect(
    visibleNavigation(page).getByRole('link', { exact: true, name: 'projects' })
  ).toBeFocused();

  await page.setViewportSize({ height: 260, width: 1280 });
  await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
  await visibleNavigation(page).getByRole('link', { exact: true, name: 'about' }).focus();
  await page.setViewportSize({ height: 260, width: 640 });
  await expect(toggle(page)).toBeFocused();
  await expectInsideViewport(toggle(page));
  await page.keyboard.press('Enter');
  await expect(mobilePanel(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await page.setViewportSize({ height: 500, width: 640 });
  await toggle(page).click();
  await mobilePanel(page).getByRole('link', { exact: true, name: 'about' }).focus();
  await visibleNavigation(page).evaluate(nav => {
    const top = nav.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      behavior: 'instant',
      top: Math.max(0, top - window.innerHeight + 5),
    });
  });
  await page.keyboard.press('Escape');
  await expect(toggle(page)).toBeFocused();
  await expectInsideViewport(toggle(page));

  await toggle(page).click();
  await toggle(page).press('Tab');
  await expect(mobilePanel(page).getByRole('link', { exact: true, name: 'about' })).toBeFocused();
  await visibleNavigation(page).evaluate(nav => {
    const top = nav.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      behavior: 'instant',
      top: Math.max(0, top - window.innerHeight + 5),
    });
  });
  await page.keyboard.press('Shift+Tab');
  await expect(toggle(page)).toBeFocused();
  await expectInsideViewport(toggle(page));

  await page.keyboard.press('Escape');
  await expect(mobilePanel(page)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
  await page.keyboard.press('Enter');
  await expect(mobilePanel(page)).toBeVisible();
  await expectInsideViewport(toggle(page));
});

test('falls back to mobile navigation at 1280px when root font size is 32px', async ({
  browserName,
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 1280 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });

  await expect(visibleNavigation(page)).toHaveCount(1);
  await expect(visibleNavigation(page)).toHaveAttribute('id', 'mobile-navigation');
  await expect(toggle(page)).toBeVisible();
  await waitForNavigationHydration(page);
  await toggle(page).click();
  await expectInsideViewport(mobilePanel(page));
  await page.keyboard.press('Escape');

  await page.setViewportSize({ height: 260, width: 1280 });
  await page.locator('#connect').evaluate(el => el.scrollIntoView({ block: 'start' }));
  await expect(toggle(page)).toContainText('connect');
  await toggle(page).click();
  await expectInsideViewport(mobilePanel(page));
  const active = mobilePanel(page).locator('[aria-current="location"]');
  await expectInsideViewport(active);
  await toggle(page).press('Tab');
  const first = mobilePanel(page).getByRole('link').first();
  await expect(first).toBeFocused();
  await expectInsideViewport(first);
  const firstInList = await first.evaluate(el => {
    const list = el.closest('ul');
    if (!list) {
      throw new Error('Missing navigation list');
    }
    const row = el.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    return {
      bottom: row.bottom,
      listBottom: bounds.bottom,
      listTop: bounds.top,
      top: row.top,
    };
  });
  expect(firstInList.top).toBeGreaterThanOrEqual(firstInList.listTop - 0.5);
  expect(firstInList.bottom).toBeLessThanOrEqual(firstInList.listBottom + 0.5);

  await page.keyboard.press('Escape');
  await expect(mobilePanel(page)).toHaveCount(0);

  await toggle(page).press('Enter');
  await expect(mobilePanel(page)).toBeVisible();
  await page.evaluate(() =>
    window.scrollTo({
      behavior: 'instant',
      top: document.documentElement.scrollHeight,
    })
  );
  await expect(mobilePanel(page)).toHaveCount(0);

  await page.locator('#work').evaluate(el => el.scrollIntoView());
  await expect(toggle(page)).toContainText('work');
  await toggle(page).press('Enter');
  const backToTop = mobilePanel(page).getByRole('button', {
    name: 'back to top',
  });
  await backToTop.focus();
  await page.keyboard.press('Enter');
  await expect(mobilePanel(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await tabToLink(page, browserName);
  await expect(page.getByRole('button', { name: /ASCII mode/u })).toBeFocused();

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await page.setViewportSize({ height: 256, width: 320 });
  await page.locator('#work').evaluate(el => el.scrollIntoView());
  await expect(toggle(page)).toContainText('work');
  await toggle(page).press('Enter');
  await backToTop.focus();
  await page.keyboard.press('Enter');
  await expect(mobilePanel(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await tabToLink(page, browserName);
  await expect(page.getByRole('button', { name: /ASCII mode/u })).toBeFocused();

  await page.setViewportSize({ height: 844, width: 390 });
  await toggle(page).click();
  await mobilePanel(page).getByRole('link', { exact: true, name: 'projects' }).click();
  await expect(mobilePanel(page)).toHaveCount(0);
  await tabToLink(page, browserName);
  await expect(page.getByRole('link', { name: 'voomy website' })).toBeFocused();

  await page.setViewportSize({ height: 260, width: 1280 });
  await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
  const desktopProjects = visibleNavigation(page).getByRole('link', {
    exact: true,
    name: 'projects',
  });
  await tabToLink(page, browserName);
  await desktopProjects.focus();
  await page.keyboard.press('Enter');
  await expect(visibleNavigation(page).getByRole('button', { name: 'back to top' })).toBeVisible();
  await expectInsideViewport(desktopProjects);
  await expect
    .poll(() =>
      desktopProjects.evaluate(el => {
        const list = el.closest('ul');
        if (!list) {
          return false;
        }
        const row = el.getBoundingClientRect();
        const bounds = list.getBoundingClientRect();
        return row.top >= bounds.top - 0.5 && row.bottom <= bounds.bottom + 0.5;
      })
    )
    .toBe(true);

  const desktopWork = visibleNavigation(page).getByRole('link', {
    exact: true,
    name: 'work',
  });
  await desktopWork.focus();
  await page.keyboard.press('Enter');
  await expect(desktopWork).toHaveAttribute('aria-current', 'location');
  await visibleNavigation(page).getByRole('link', { exact: true, name: 'connect' }).focus();
  await page.getByRole('link', { name: 'résumé pdf' }).focus();
  await expectInsideViewport(desktopWork);
});

test('Shift+Tab keeps focused section controls clear of sticky mobile navigation', async ({
  browserName,
  page,
}) => {
  const shiftTab = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  const assertFocusBelowNav = async () => {
    const nextLink = page.getByRole('link', {
      name: 'Garrote website',
    });
    const voomyPreview = page.getByRole('button', { name: 'voomy preview' });
    await nextLink.evaluate(el => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ behavior: 'instant', top: top - 110 });
    });
    await nextLink.focus();
    await page.keyboard.press(shiftTab);
    await expect(voomyPreview).toBeFocused();

    const clearance = await voomyPreview.evaluate(el => {
      const nav = document.querySelector('#mobile-navigation');
      if (!nav) {
        throw new Error('Missing mobile navigation');
      }
      const style = getComputedStyle(el);
      const outlineExtent =
        Number(style.outlineWidth.replace(/px$/u, '')) +
        Number(style.outlineOffset.replace(/px$/u, ''));
      return {
        buttonTopWithRing: el.getBoundingClientRect().top - outlineExtent,
        navBottom: nav.getBoundingClientRect().bottom,
      };
    });
    expect(clearance.buttonTopWithRing).toBeGreaterThanOrEqual(clearance.navBottom);
  };

  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await waitForNavigationHydration(page);
  await assertFocusBelowNav();

  const skillsAll = page.locator('#skills').getByRole('button', { exact: true, name: 'all' });
  const skillsBackend = page
    .locator('#skills')
    .getByRole('button', { exact: true, name: 'backend' });
  await skillsBackend.focus();
  await skillsAll.evaluate(el => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ behavior: 'instant', top: top - 45 });
  });
  expect(await skillsAll.evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(57);
  await page.keyboard.press('ArrowLeft');
  await expect(skillsAll).toBeFocused();
  const skillsClearance = await skillsAll.evaluate(el => {
    const nav = document.querySelector('#mobile-navigation');
    if (!nav) {
      throw new Error('Missing mobile navigation');
    }
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    return {
      buttonTopWithRing: el.getBoundingClientRect().top - outlineExtent,
      navBottom: nav.getBoundingClientRect().bottom,
    };
  });
  expect(skillsClearance.buttonTopWithRing).toBeGreaterThanOrEqual(skillsClearance.navBottom);

  const voomyPreview = page.getByRole('button', { name: 'voomy preview' });
  await voomyPreview.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await voomyPreview.press('Enter');
  await expect(page.getByRole('dialog', { name: 'voomy preview' })).toBeVisible();
  await voomyPreview.evaluate(el => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ behavior: 'instant', top: top - 20 });
  });
  await page.keyboard.press('Escape');
  await expect(voomyPreview).toBeFocused();
  const escapeClearance = await voomyPreview.evaluate(el => {
    const nav = document.querySelector('#mobile-navigation');
    if (!nav) {
      throw new Error('Missing mobile navigation');
    }
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    return {
      buttonTopWithRing: el.getBoundingClientRect().top - outlineExtent,
      navBottom: nav.getBoundingClientRect().bottom,
    };
  });
  expect(escapeClearance.buttonTopWithRing).toBeGreaterThanOrEqual(escapeClearance.navBottom);

  await voomyPreview.press('Enter');
  await expect(page.getByRole('dialog', { name: 'voomy preview' })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
  await page.keyboard.press('Escape');
  await expect(voomyPreview).toBeFocused();
  const escapeBelowClearance = await voomyPreview.evaluate(el => {
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    const rect = el.getBoundingClientRect();
    return {
      bottomWithRing: rect.bottom + outlineExtent,
      innerHeight: window.innerHeight,
      topWithRing: rect.top - outlineExtent,
    };
  });
  expect(escapeBelowClearance.bottomWithRing).toBeLessThanOrEqual(escapeBelowClearance.innerHeight);

  const databases = page.locator('#skills').getByRole('button', { exact: true, name: 'databases' });
  const messaging = page.locator('#skills').getByRole('button', { exact: true, name: 'messaging' });
  await messaging.evaluate(el => {
    const bottom = el.getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo({
      behavior: 'instant',
      top: bottom - window.innerHeight + 20,
    });
  });
  await databases.focus();
  await page.keyboard.press('ArrowRight');
  await expect(messaging).toBeFocused();
  const bottomRingClearance = await messaging.evaluate(el => {
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    return {
      bottomWithRing: el.getBoundingClientRect().bottom + outlineExtent,
      innerHeight: window.innerHeight,
    };
  });
  expect(bottomRingClearance.bottomWithRing).toBeLessThanOrEqual(bottomRingClearance.innerHeight);

  await page.setViewportSize({ height: 720, width: 1280 });
  await voomyPreview.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await voomyPreview.press('Enter');
  await expect(page.getByRole('dialog', { name: 'voomy preview' })).toBeVisible();
  await voomyPreview.evaluate(el => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ behavior: 'instant', top: top + 300 });
  });
  await page.keyboard.press('Escape');
  await expect(voomyPreview).toBeFocused();
  const desktopEscape = await voomyPreview.evaluate(el => {
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    return el.getBoundingClientRect().top - outlineExtent;
  });
  expect(desktopEscape).toBeGreaterThanOrEqual(0);

  await page.setViewportSize({ height: 320, width: 667 });
  const latencyTrigger = page.getByRole('button', {
    name: '800 ms to 150 ms',
  });
  await latencyTrigger.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await latencyTrigger.press('Enter');
  await expect(page.getByRole('dialog', { name: '800 ms to 150 ms' })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ behavior: 'instant', top: 0 }));
  await page.keyboard.press('Escape');
  await expect(latencyTrigger).toBeFocused();
  const topExtremeClearance = await latencyTrigger.evaluate(el => {
    const nav = document.querySelector('#mobile-navigation');
    if (!nav) {
      throw new Error('Missing mobile navigation');
    }
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    const rect = el.getBoundingClientRect();
    return {
      bottomWithRing: rect.bottom + outlineExtent,
      innerHeight: window.innerHeight,
      navBottom: nav.getBoundingClientRect().bottom,
      topWithRing: rect.top - outlineExtent,
    };
  });
  expect(topExtremeClearance.topWithRing).toBeGreaterThanOrEqual(topExtremeClearance.navBottom);
  expect(topExtremeClearance.bottomWithRing).toBeLessThanOrEqual(topExtremeClearance.innerHeight);

  await page.setViewportSize({ height: 260, width: 1280 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  await latencyTrigger.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await latencyTrigger.press('Enter');
  await expect(page.getByRole('dialog', { name: '800 ms to 150 ms' })).toBeVisible();
  await page.evaluate(() =>
    window.scrollTo({
      behavior: 'instant',
      top: document.documentElement.scrollHeight,
    })
  );
  await page.keyboard.press('Escape');
  await expect(latencyTrigger).toBeFocused();
  const bottomExtremeClearance = await latencyTrigger.evaluate(el => {
    const nav = document.querySelector('#mobile-navigation');
    if (!nav) {
      throw new Error('Missing mobile navigation');
    }
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    const rect = el.getBoundingClientRect();
    return {
      bottomWithRing: rect.bottom + outlineExtent,
      innerHeight: window.innerHeight,
      navBottom: nav.getBoundingClientRect().bottom,
      topWithRing: rect.top - outlineExtent,
    };
  });
  expect(bottomExtremeClearance.topWithRing).toBeGreaterThanOrEqual(
    bottomExtremeClearance.navBottom
  );
  expect(bottomExtremeClearance.bottomWithRing).toBeLessThanOrEqual(
    bottomExtremeClearance.innerHeight
  );
  await assertFocusBelowNav();

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto('/registry');
  await page.evaluate(() => document.fonts.ready);
  await waitForNavigationHydration(page);
  const firstSection = page.locator('#comet-progress');
  const activePanel = firstSection.locator('[role="tabpanel"][data-selected]');
  const firstCopy = activePanel.getByRole('button', { name: 'copy code' });
  const firstPre = activePanel.locator("pre[tabindex='0']");
  await firstCopy.focus();
  await firstPre.evaluate(el => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ behavior: 'instant', top: top - 10 });
  });
  expect(await firstPre.evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(57);
  await tabToLink(page, browserName);
  await expect(firstPre).toBeFocused();
  const firstPreClearance = await firstPre.evaluate(el => {
    const nav = document.querySelector('#mobile-navigation');
    if (!nav) {
      throw new Error('Missing mobile navigation');
    }
    return {
      navBottom: nav.getBoundingClientRect().bottom,
      preTop: el.getBoundingClientRect().top,
    };
  });
  expect(firstPreClearance.preTop).toBeGreaterThanOrEqual(firstPreClearance.navBottom);

  const useTab = firstSection.getByRole('tab', { name: 'use' });
  await useTab.click();
  await expect(useTab).toHaveAttribute('aria-selected', 'true');
  const tallCopy = activePanel.getByRole('button', { name: 'copy code' });
  const tallPre = activePanel.locator("pre[tabindex='0']");
  await tallCopy.focus();
  await tabToLink(page, browserName);
  await expect(tallPre).toBeFocused();
  expect(
    await tallPre.evaluate(el => {
      const card = el.closest('.rounded-md');
      return card ? getComputedStyle(card).outlineStyle : '';
    })
  ).toBe('solid');
  await page.locator('h1').click();
  await tallPre.click();
  await expect(tallPre).toBeFocused();
  expect(
    await tallPre.evaluate(el => {
      const card = el.closest('.rounded-md');
      return card ? getComputedStyle(card).outlineStyle : '';
    })
  ).toBe('none');

  await page.setViewportSize({ height: 260, width: 1280 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
    window.scrollTo({ behavior: 'instant', top: 0 });
  });
  await page.getByRole('link', { name: 'website source code on GitHub' }).focus();
  await tabToLink(page, browserName);
  const homeLink = page.getByRole('link', { exact: true, name: 'home' });
  await expect(homeLink).toBeFocused();
  const homeClearance = await homeLink.evaluate(el => {
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, '')) +
      Number(style.outlineOffset.replace(/px$/u, ''));
    return {
      bottomWithRing: el.getBoundingClientRect().bottom + outlineExtent,
      innerHeight: window.innerHeight,
    };
  });
  expect(homeClearance.bottomWithRing).toBeLessThanOrEqual(homeClearance.innerHeight);
});

test('scrollspy visits every section in both directions without changing the URL', async ({
  page,
}) => {
  await openPage(page);
  await page.setViewportSize({ height: 1000, width: 1440 });
  const expected = await visibleNavigation(page)
    .getByRole('link')
    .evaluateAll(links => links.map(link => link.getAttribute('href')?.slice(1)));
  const observed = await page.evaluate(async () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- Browser evaluation must keep the frame-driven scanner inside its serialized callback.
    const scan = async (positions: number[]) => {
      const ids: string[] = [];
      for (const y of positions) {
        scrollTo({ behavior: 'instant', top: y });
        // oxlint-disable-next-line no-await-in-loop -- Wait two animation frames at each sequential scroll position for scroll and React updates.
        await new Promise<void>(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        const id = document
          .querySelector('[aria-current="location"]')
          ?.getAttribute('href')
          ?.slice(1);
        if (id && ids.at(-1) !== id) {
          ids.push(id);
        }
      }
      return ids;
    };
    const positions = [
      ...Array.from({ length: Math.ceil(max / 20) }, (_, index) => index * 20),
      max,
    ];
    return {
      down: await scan(positions),
      up: await scan(positions.toReversed()),
    };
  });
  expect(observed.down).toEqual(expected);
  expect(observed.up).toEqual(expected.toReversed());
  await expect(page).toHaveURL('/');
});

for (const withoutNavigationAPI of [false, true]) {
  test(`native fragments retain reading position across history and reload${withoutNavigationAPI ? ' without Navigation API' : ''}`, async ({
    page,
  }) => {
    if (withoutNavigationAPI) {
      await page.addInitScript(() =>
        Object.defineProperty(window, 'navigation', {
          configurable: true,
          value: undefined,
        })
      );
    }
    await openPage(page);
    await page.setViewportSize({ height: 1000, width: 1440 });
    await page.evaluate(() => {
      location.hash = 'connect';
    });
    await expect(page).toHaveURL(/#connect$/u);
    await expect(
      visibleNavigation(page).getByRole('link', {
        exact: true,
        name: 'connect',
      })
    ).toHaveAttribute('aria-current', 'location');
    await page.evaluate(() => scrollTo({ behavior: 'instant', top: 1600 }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(1600);
    await visibleNavigation(page).getByRole('link', { exact: true, name: 'work' }).click();
    await expect(page).toHaveURL(/#work$/u);
    const workPosition = await page.evaluate(() => scrollY);
    await page.evaluate(() => {
      document.documentElement.dataset['historyDocument'] = 'same';
    });
    await page.goBack();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(1600);
    await expect(page.locator('html')).toHaveAttribute('data-history-document', 'same');
    await page.goForward();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(workPosition);
    await page.goBack();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(1600);
    await page.reload();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(1600);
    await expect(page).toHaveURL(/#connect$/u);
  });
}

test('an initial deep link selects its section and back to top preserves the query', async ({
  page,
}) => {
  await page.setViewportSize({ height: 1000, width: 1440 });
  await page.goto('/?source=navigation-test#connect');
  await expect(
    visibleNavigation(page).getByRole('link', { exact: true, name: 'connect' })
  ).toHaveAttribute('aria-current', 'location');
  await visibleNavigation(page).getByRole('button', { name: 'back to top' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page).toHaveURL('/?source=navigation-test');
  await expect(visibleNavigation(page).locator('[aria-current="location"]')).toHaveCount(0);
});

test('the header connect link reaches contacts from the registry and again on the same hash', async ({
  page,
  browserName,
}) => {
  await openPage(page, '/registry');
  await page.setViewportSize({ height: 1000, width: 1440 });
  const headerLink = page.locator('a[href="/#connect"]');
  await headerLink.press('Enter');
  await expect(page).toHaveURL('/#connect');
  const connect = visibleNavigation(page).getByRole('link', {
    exact: true,
    name: 'connect',
  });
  await expect(connect).toHaveAttribute('aria-current', 'location');
  await page.evaluate(() => scrollTo({ behavior: 'instant', top: 0 }));
  await expect(connect).not.toHaveAttribute('aria-current', 'location');
  const historyLength = await page.evaluate(() => history.length);
  await headerLink.press('Enter');
  await expect(connect).toHaveAttribute('aria-current', 'location');
  await expect(page).toHaveURL('/#connect');
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  await tabToLink(page, browserName);
  await expect(page.locator('#connect').getByRole('link').first()).toBeFocused();
});

test('activating header connect with the mobile menu open moves Tab to the first contact', async ({
  page,
  browserName,
}) => {
  await openPage(page);
  await toggle(page).press('Enter');
  await expect(mobilePanel(page)).toBeVisible();
  await page.locator('a[href="/#connect"]').dispatchEvent('click');
  await expect(mobilePanel(page)).toHaveCount(0);
  await tabToLink(page, browserName);
  await expect(page.locator('#connect').getByRole('link').first()).toBeFocused();
});

test.describe('animated navigation', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('a new section interrupts smooth scrolling and history restores the interrupted position', async ({
    page,
  }) => {
    await openPage(page);
    await page.setViewportSize({ height: 1000, width: 1440 });
    const work = visibleNavigation(page).getByRole('link', {
      exact: true,
      name: 'work',
    });
    const workPosition = await page
      .locator('section#work')
      .evaluate(section => section.getBoundingClientRect().top + scrollY);
    const lastPosition = await page.evaluate(
      () => document.documentElement.scrollHeight - innerHeight
    );
    await work.evaluate(link => {
      window.addEventListener('scrollend', () => {
        link.dataset['settledPosition'] = String(scrollY);
      });
      link.addEventListener(
        'click',
        () => {
          link.dataset['interruptedPosition'] = String(scrollY);
        },
        { capture: true, once: true }
      );
    });
    await visibleNavigation(page).getByRole('link', { exact: true, name: 'connect' }).click();
    await expect.poll(() => page.evaluate(() => scrollY), { intervals: [16] }).toBeGreaterThan(0);
    await work.click();
    const interruptedPosition = Number(await work.getAttribute('data-interrupted-position'));
    expect(interruptedPosition).toBeGreaterThan(0);
    expect(interruptedPosition).toBeLessThan(lastPosition);
    // At a fractional target WebKit can stop just below it and Chromium just above it.
    await expect
      .poll(async () =>
        Math.abs(Number(await work.getAttribute('data-settled-position')) - workPosition)
      )
      .toBeLessThan(1);
    await expect(work).toHaveAttribute('aria-current', 'location');

    await page.goBack();
    await expect(page).toHaveURL(/#connect$/u);
    // Firefox can expose fractional CSS pixels after restoring a smooth-scroll frame.
    await expect
      .poll(() => page.evaluate(position => Math.abs(scrollY - position), interruptedPosition))
      .toBeLessThan(1);
    await page.goForward();
    await expect(page).toHaveURL(/#work$/u);
    await expect
      .poll(() => page.evaluate(position => Math.abs(scrollY - position), workPosition))
      .toBeLessThan(1);
    await visibleNavigation(page).getByRole('button', { name: 'back to top' }).click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(page).toHaveURL('/');
  });
});

for (const width of [375, 768]) {
  test(`mobile navigation toggles full-bleed sticky backdrop without horizontal overflow at ${String(width)}px`, async ({
    page,
  }) => {
    await openPage(page, '/registry', { height: 812, width });

    const nav = page.locator('#mobile-navigation');
    await expect(nav).not.toHaveAttribute('data-stuck', '');

    await page.evaluate(() => scrollTo({ behavior: 'instant', top: 600 }));
    await expect(nav).toHaveAttribute('data-stuck', '');

    const metrics = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      navHeight: document.querySelector('#mobile-navigation')?.getBoundingClientRect().height ?? 0,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(metrics.scrollWidth).toBe(metrics.innerWidth);
    expect(metrics.navHeight).toBeGreaterThanOrEqual(56);

    await page.evaluate(() => scrollTo({ behavior: 'instant', top: 0 }));
    await expect(nav).not.toHaveAttribute('data-stuck', '');
  });
}
