import { expect, test } from "playwright/test";

const shortLatency = "800 ms to 150 ms";
const longLatency = "15 seconds to 500 ms";
const borya = "Borya the Welsh Corgi";
const voomy = "voomy preview";
const t3Usage = "T3Usage preview";
const asciiCard = "ASCII profile card preview";

const svgBody = (width: number, height: number, fill: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(width)} ${String(height)}" width="${String(width)}" height="${String(height)}"><rect width="${String(width)}" height="${String(height)}" fill="${fill}"/></svg>`;

const remotePreviewSvgs: Readonly<Record<string, string>> = {
  "https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/dark_mode.svg":
    svgBody(1195, 672, "#0e0e11"),
  "https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/light_mode.svg":
    svgBody(1195, 672, "#fffdfa"),
  "https://raw.githubusercontent.com/hu553in/t3-usage/main/assets/screenshots/popover.svg":
    svgBody(1158, 786, "#171717"),
  "https://voomy.tv/opengraph-image?locale=en": svgBody(1200, 630, "#09111b"),
};

test.beforeEach(async ({ page }) => {
  await page.goto("/#work");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('a[href="#work"]')).toHaveAttribute(
    "aria-current",
    "location"
  );
});

test("hover crosses into the preview, click pins it, and clicking again closes it", async ({
  page,
}) => {
  await page.clock.install();
  const trigger = page.getByRole("button", { name: shortLatency });
  const panel = page.getByRole("dialog", { name: shortLatency });
  await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await trigger.hover();
  await expect(panel).toBeVisible();
  const { x, y } = await trigger.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top - 4 };
  });
  await page.mouse.move(x, y);
  await page.clock.fastForward(300);
  await expect(panel).toBeVisible();
  await panel.hover();

  await page.mouse.move(4, 4);
  await expect(panel).toHaveCount(0);

  await trigger.hover();
  await expect(panel).toBeVisible();
  await trigger.click();
  await page.mouse.move(4, 4);
  await page.clock.fastForward(300);
  await expect(panel).toBeVisible();
  await trigger.click();
  await expect(panel).toHaveCount(0);
});

test("hover previews stay closed while mobile page navigation is open", async ({
  page,
}) => {
  await page.clock.install();
  await page.route(
    "https://voomy.tv/opengraph-image?locale=en",
    async (route) => {
      await route.fulfill({
        body: svgBody(1200, 630, "#09111b"),
        contentType: "image/svg+xml",
        status: 200,
      });
    }
  );
  await page.setViewportSize({ height: 844, width: 390 });
  const trigger = page.getByRole("button", { name: voomy });
  await trigger.evaluate((el) => {
    window.scrollBy(0, el.getBoundingClientRect().top - 470);
  });
  await page.getByRole("button", { name: /on this page/u }).click();
  await expect(
    page.getByRole("dialog", { name: "page sections" })
  ).toBeVisible();
  await trigger.hover();
  await page.clock.fastForward(300);
  await expect(page.getByRole("dialog", { name: voomy })).toHaveCount(0);
  await expect(
    page.getByRole("dialog", { name: "page sections" })
  ).toBeVisible();
});

test("keyboard preview focus stays clear of sticky navigation and opens offscreen triggers in view", async ({
  browserName,
  page,
}) => {
  const shiftTab = browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab";
  await page.setViewportSize({ height: 720, width: 390 });
  const trigger = page.getByRole("button", { name: shortLatency });
  const panel = page.getByRole("dialog", { name: shortLatency });

  await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();
  await trigger.evaluate((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ behavior: "instant", top: top - 20 });
  });
  await page.keyboard.press(shiftTab);
  await expect(trigger).toBeFocused();
  const returnClearance = await trigger.evaluate((el) => {
    const nav = document.querySelector("#mobile-navigation");
    if (!nav) {
      throw new Error("Missing mobile navigation");
    }
    const style = getComputedStyle(el);
    const outlineExtent =
      Number(style.outlineWidth.replace(/px$/u, "")) +
      Number(style.outlineOffset.replace(/px$/u, ""));
    return {
      navBottom: nav.getBoundingClientRect().bottom,
      topWithRing: el.getBoundingClientRect().top - outlineExtent,
    };
  });
  expect(returnClearance.topWithRing).toBeGreaterThanOrEqual(
    returnClearance.navBottom
  );

  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await trigger.focus();
  await page.evaluate(() => window.scrollBy({ behavior: "instant", top: 900 }));
  expect(
    await trigger.evaluate((el) => el.getBoundingClientRect().bottom)
  ).toBeLessThan(0);
  await page.keyboard.press("Enter");
  await expect(panel).toBeVisible();
  const openedBounds = await panel.evaluate((el) => {
    const nav = document.querySelector("#mobile-navigation");
    if (!nav) {
      throw new Error("Missing mobile navigation");
    }
    const rect = el.getBoundingClientRect();
    return {
      bottom: rect.bottom,
      innerHeight: window.innerHeight,
      navBottom: nav.getBoundingClientRect().bottom,
      top: rect.top,
    };
  });
  expect(openedBounds.top).toBeGreaterThanOrEqual(openedBounds.navBottom);
  expect(openedBounds.bottom).toBeLessThanOrEqual(openedBounds.innerHeight);
});

test("keyboard users can dismiss a preview or tab through it", async ({
  browserName,
  page,
}) => {
  await page.clock.install();
  const trigger = page.getByRole("button", { name: shortLatency });
  const panel = page.getByRole("dialog");
  await trigger.press("Enter");
  await expect(panel).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.press("Space");
  await expect(panel).toBeFocused();
  await page.getByRole("button", { name: longLatency }).hover();
  await page.clock.fastForward(300);
  await expect(panel).toBeFocused();
  const tabKey = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await page.keyboard.press(tabKey);
  const componentLink = panel.getByRole("link", { name: "Comet progress" });
  await expect(componentLink).toBeFocused();
  await expect(componentLink).toHaveAttribute(
    "href",
    "/registry#comet-progress"
  );
  await page.mouse.move(4, 4);
  await page.getByRole("button", { name: longLatency }).hover();
  await page.clock.fastForward(300);
  await expect(componentLink).toBeFocused();
  await page.keyboard.press(tabKey);
  await expect(panel).toHaveCount(0);

  await page.setViewportSize({ height: 256, width: 320 });
  await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await trigger.press("Enter");
  await expect(panel).toBeFocused();
  await page.keyboard.press(tabKey);
  await expect(componentLink).toBeFocused();
  const [linkMetrics, panelMetrics] = await Promise.all([
    componentLink.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const outlineExtent =
        Number(style.outlineWidth.replace(/px$/u, "")) +
        Number(style.outlineOffset.replace(/px$/u, ""));
      return {
        bottom: rect.bottom + outlineExtent,
        outlineExtent,
        top: rect.top - outlineExtent,
      };
    }),
    panel.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const top = rect.top + el.clientTop;
      return {
        bottom: top + el.clientHeight,
        top,
      };
    }),
  ]);
  expect(linkMetrics.outlineExtent).toBeGreaterThan(0);
  expect(linkMetrics.top).toBeGreaterThanOrEqual(panelMetrics.top);
  expect(linkMetrics.bottom).toBeLessThanOrEqual(panelMetrics.bottom);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "10px";
  });
  await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await trigger.press("Enter");
  await expect(panel).toBeFocused();
  await page.keyboard.press(tabKey);
  await expect(componentLink).toBeFocused();
  const [smallRootLinkMetrics, smallRootPanelMetrics] = await Promise.all([
    componentLink.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const outlineExtent =
        Number(style.outlineWidth.replace(/px$/u, "")) +
        Number(style.outlineOffset.replace(/px$/u, ""));
      return {
        bottom: rect.bottom + outlineExtent,
        top: rect.top - outlineExtent,
      };
    }),
    panel.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const top = rect.top + el.clientTop;
      return {
        bottom: top + el.clientHeight,
        top,
      };
    }),
  ]);
  expect(smallRootLinkMetrics.top).toBeGreaterThanOrEqual(
    smallRootPanelMetrics.top
  );
  expect(smallRootLinkMetrics.bottom).toBeLessThanOrEqual(
    smallRootPanelMetrics.bottom
  );
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  const assertOffscreenTabRevealsLink = async (options: {
    fontSize?: string;
    height: number;
    scroll: "bottom" | "delta" | "top";
    width: number;
  }) => {
    await page.setViewportSize({
      height: options.height,
      width: options.width,
    });
    await page.evaluate((fontSize) => {
      document.documentElement.style.fontSize = fontSize;
    }, options.fontSize ?? "");
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await trigger.press("Enter");
    await expect(panel).toBeFocused();
    await page.evaluate((scrollMode) => {
      if (scrollMode === "top") {
        window.scrollTo({ behavior: "instant", top: 0 });
      } else if (scrollMode === "bottom") {
        window.scrollTo({
          behavior: "instant",
          top: document.documentElement.scrollHeight,
        });
      } else {
        window.scrollBy({ behavior: "instant", top: 1400 });
      }
    }, options.scroll);
    await page.keyboard.press(tabKey);
    await expect(componentLink).toBeFocused();
    await expect
      .poll(async () => {
        const [linkBox, dialogBox, viewportHeight] = await Promise.all([
          componentLink.evaluate((el) => {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            const outlineExtent =
              Number(style.outlineWidth.replace(/px$/u, "")) +
              Number(style.outlineOffset.replace(/px$/u, ""));
            return {
              bottom: rect.bottom + outlineExtent,
              outlineExtent,
              top: rect.top - outlineExtent,
            };
          }),
          panel.evaluate((el) => {
            const rect = el.getBoundingClientRect();
            const innerTop = rect.top + el.clientTop;
            return {
              bottom: rect.bottom,
              innerBottom: innerTop + el.clientHeight,
              innerTop,
              top: rect.top,
            };
          }),
          page.evaluate(() => window.innerHeight),
        ]);
        return (
          linkBox.outlineExtent > 0 &&
          dialogBox.top >= 0 &&
          dialogBox.bottom <= viewportHeight + 1 &&
          linkBox.top >= Math.max(0, dialogBox.innerTop - 0.5) &&
          linkBox.bottom <=
            Math.min(viewportHeight, dialogBox.innerBottom) + 0.5
        );
      })
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  };

  await assertOffscreenTabRevealsLink({
    height: 844,
    scroll: "delta",
    width: 390,
  });
  await assertOffscreenTabRevealsLink({
    height: 720,
    scroll: "delta",
    width: 1280,
  });
  await assertOffscreenTabRevealsLink({
    height: 720,
    scroll: "top",
    width: 1280,
  });
  await assertOffscreenTabRevealsLink({
    height: 256,
    scroll: "top",
    width: 320,
  });
  await assertOffscreenTabRevealsLink({
    fontSize: "32px",
    height: 260,
    scroll: "bottom",
    width: 1280,
  });
  await assertOffscreenTabRevealsLink({
    fontSize: "32px",
    height: 260,
    scroll: "top",
    width: 1280,
  });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });
});

test("switching pinned previews exposes durations under reduced motion", async ({
  page,
}) => {
  const panel = page.getByRole("dialog");
  const short = page.getByRole("button", { name: shortLatency });
  await short.click();
  await expect(panel).toHaveAccessibleName(shortLatency);
  await expect(panel.getByText("150 ms")).toBeVisible();

  await page.getByRole("button", { name: longLatency }).click();
  await expect(panel).toMatchAriaSnapshot(`
    - dialog "15 seconds to 500 ms":
      - text: before 15 s after 500 ms
      - link "Comet progress":
        - /url: /registry#comet-progress
  `);
  await short.hover();
  await expect(panel).toHaveAccessibleName(shortLatency);
  await short.click();
  await expect(panel).toBeVisible();
  await page.mouse.click(4, 100);
  await expect(panel).toHaveCount(0);
});

test.describe("touch previews", () => {
  test.use({ hasTouch: true, viewport: { height: 660, width: 320 } });

  test("taps switch previews and the whole photo still fits after rotation", async ({
    page,
  }) => {
    const panel = page.getByRole("dialog");
    await page.getByRole("button", { name: shortLatency }).tap();
    await expect(panel).toBeInViewport({ ratio: 1 });

    const trigger = page.getByRole("button", { name: borya });
    await trigger.evaluate((el) =>
      window.scrollBy(
        0,
        el.getBoundingClientRect().top - window.innerHeight / 4
      )
    );
    await trigger.tap();
    await expect(panel).toHaveAccessibleName(borya);
    const photo = panel.getByRole("img", { name: borya });
    await photo.evaluate((img: HTMLImageElement) => img.decode());
    await expect(panel).toHaveCSS("width", "240px");
    await expect(panel).toBeInViewport({ ratio: 1 });

    await page.setViewportSize({ height: 320, width: 667 });
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(panel).toBeInViewport({ ratio: 1 });
    const ratio = await photo.evaluate((img) => {
      const { width, height } = img.getBoundingClientRect();
      return width / height;
    });
    expect(ratio).toBeCloseTo(0.75);
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);
    await page.touchscreen.tap(4, 100);
    await expect(panel).toHaveCount(0);
  });
});

test.describe("remote image previews", () => {
  test.use({ colorScheme: "light" });

  test("sizes voomy, T3Usage, and ASCII profile card within desktop and constrained viewports", async ({
    page,
  }) => {
    await page.route(
      /^https:\/\/(?:raw\.githubusercontent\.com|voomy\.tv)\//u,
      async (route) => {
        const body = remotePreviewSvgs[route.request().url()];
        if (!body) {
          await route.abort();
          return;
        }
        await route.fulfill({
          body,
          contentType: "image/svg+xml",
          status: 200,
        });
      }
    );

    const panel = page.getByRole("dialog");

    const voomyTrigger = page.getByRole("button", { name: voomy });
    await expect(voomyTrigger).toHaveText("preview");
    await voomyTrigger.evaluate((el) =>
      window.scrollBy(
        0,
        el.getBoundingClientRect().top - window.innerHeight * 0.75
      )
    );
    await voomyTrigger.click();
    await expect(panel).toHaveAccessibleName(voomy);
    const voomyImage = panel.getByRole("img", {
      name: "voomy creator platform card",
    });
    await voomyImage.evaluate((img: HTMLImageElement) => img.decode());
    await expect(panel).toHaveCSS("width", "576px");
    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    await page.setViewportSize({ height: 320, width: 667 });
    await voomyTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(panel).toBeInViewport({ ratio: 1 });
    const voomyConstrained = await voomyImage.evaluate((img) => {
      const { height, width } = img.getBoundingClientRect();
      return { height, width };
    });
    expect(voomyConstrained.width).toBeLessThan(576);
    expect(voomyConstrained.width / voomyConstrained.height).toBeCloseTo(
      1200 / 630,
      1
    );
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    await page.setViewportSize({ height: 720, width: 1280 });
    const t3UsageTrigger = page.getByRole("button", { name: t3Usage });
    await expect(t3UsageTrigger).toHaveText("preview");
    await t3UsageTrigger.evaluate((el) =>
      window.scrollBy(
        0,
        el.getBoundingClientRect().top - window.innerHeight * 0.75
      )
    );
    await t3UsageTrigger.click();
    await expect(panel).toHaveAccessibleName(t3Usage);
    const t3UsageImage = panel.getByRole("img", {
      name: "T3Usage macOS menu bar popover",
    });
    await t3UsageImage.evaluate((img: HTMLImageElement) => img.decode());
    await expect(panel).toHaveCSS("width", "576px");
    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    await page.setViewportSize({ height: 320, width: 667 });
    await t3UsageTrigger.evaluate((el) =>
      el.scrollIntoView({ block: "center" })
    );
    await expect(panel).toBeInViewport({ ratio: 1 });
    const t3Constrained = await t3UsageImage.evaluate((img) => {
      const { height, width } = img.getBoundingClientRect();
      return { height, width };
    });
    expect(t3Constrained.width).toBeLessThan(576);
    expect(t3Constrained.width / t3Constrained.height).toBeCloseTo(
      1158 / 786,
      1
    );
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    await page.setViewportSize({ height: 720, width: 1280 });
    const asciiTrigger = page.getByRole("button", { name: asciiCard });
    await expect(asciiTrigger).toHaveText("preview");
    await asciiTrigger.evaluate((el) =>
      window.scrollBy(
        0,
        el.getBoundingClientRect().top - window.innerHeight * 0.75
      )
    );
    await asciiTrigger.click();
    await expect(panel).toHaveAccessibleName(asciiCard);
    const asciiImage = panel.getByRole("img", { name: "ASCII profile card" });
    await asciiImage.evaluate((img: HTMLImageElement) => img.decode());
    await expect(panel).toHaveCSS("width", "592px");
    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    await page.setViewportSize({ height: 320, width: 667 });
    await asciiTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(panel).toBeInViewport({ ratio: 1 });
    const asciiConstrained = await asciiImage.evaluate((img) => {
      const { height, width } = img.getBoundingClientRect();
      return { height, width };
    });
    expect(asciiConstrained.width).toBeLessThan(592);
    expect(asciiConstrained.width / asciiConstrained.height).toBeCloseTo(
      1195 / 672,
      1
    );
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    await page.setViewportSize({ height: 660, width: 320 });
    await asciiTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);
  });

  test("swaps the ASCII profile card image live when the theme changes", async ({
    page,
  }) => {
    await page.route("https://raw.githubusercontent.com/**", async (route) => {
      const body = remotePreviewSvgs[route.request().url()];
      if (!body) {
        await route.abort();
        return;
      }
      await route.fulfill({
        body,
        contentType: "image/svg+xml",
        status: 200,
      });
    });

    const trigger = page.getByRole("button", { name: asciiCard });
    const panel = page.getByRole("dialog", { name: asciiCard });
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await trigger.click();

    const image = panel.getByRole("img", { name: "ASCII profile card" });
    await expect(image).toHaveAttribute("src", /\/light_mode\.svg$/u);
    await image.evaluate((img: HTMLImageElement) => img.decode());

    await page.keyboard.press("d");
    await expect(image).toHaveAttribute("src", /\/dark_mode\.svg$/u);
    await image.evaluate((img: HTMLImageElement) => img.decode());

    await page.keyboard.press("d");
    await expect(image).toHaveAttribute("src", /\/light_mode\.svg$/u);
    await image.evaluate((img: HTMLImageElement) => img.decode());

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(image).toHaveAttribute("src", /\/dark_mode\.svg$/u);
  });

  test("shows an inline error fallback when a remote preview image fails to load", async ({
    page,
  }) => {
    let failLightAscii = true;
    await page.route("https://raw.githubusercontent.com/**", async (route) => {
      const url = route.request().url();
      if (
        url.endsWith("/dark_mode.svg") ||
        (!failLightAscii && url.endsWith("/light_mode.svg"))
      ) {
        await route.fulfill({
          body: remotePreviewSvgs[url] ?? "",
          contentType: "image/svg+xml",
          status: 200,
        });
        return;
      }
      await route.fulfill({ status: 500 });
    });

    const panel = page.getByRole("dialog");
    const t3UsageTrigger = page.getByRole("button", { name: t3Usage });
    await expect(t3UsageTrigger).toHaveText("preview");
    await t3UsageTrigger.evaluate((el) =>
      el.scrollIntoView({ block: "center" })
    );
    await t3UsageTrigger.click();
    await expect(panel.getByRole("alert")).toHaveText(
      "Unable to load the preview."
    );
    await expect(panel.getByRole("img")).toHaveCount(0);
    await expect(panel).toBeInViewport({ ratio: 1 });

    await page.evaluate(() => {
      document.documentElement.style.fontSize = "10px";
    });
    await expect(panel).toHaveCSS("width", "256px");
    expect(
      await panel
        .getByRole("alert")
        .evaluate((el) => el.getBoundingClientRect().height)
    ).toBeLessThanOrEqual(40);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await expect(panel).toHaveCSS("width", "256px");
    expect(
      await panel
        .getByRole("alert")
        .evaluate((el) => el.getBoundingClientRect().height)
    ).toBeLessThanOrEqual(40);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });

    const asciiTrigger = page.getByRole("button", { name: asciiCard });
    await expect(asciiTrigger).toHaveText("preview");
    await asciiTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await asciiTrigger.click();
    await expect(panel.getByRole("alert")).toHaveText(
      "Unable to load the preview."
    );

    await page.keyboard.press("d");
    await expect(panel.getByRole("alert")).toHaveCount(0);
    const darkImage = panel.getByRole("img", { name: "ASCII profile card" });
    await expect(darkImage).toHaveAttribute("src", /\/dark_mode\.svg$/u);
    await darkImage.evaluate((img: HTMLImageElement) => img.decode());

    failLightAscii = false;
    await page.keyboard.press("d");
    await expect(panel.getByRole("alert")).toHaveCount(0);
    const lightImage = panel.getByRole("img", { name: "ASCII profile card" });
    await expect(lightImage).toHaveAttribute("src", /\/light_mode\.svg$/u);
    await lightImage.evaluate((img: HTMLImageElement) => img.decode());

    await page.route("**/borya.jpg", (route) => route.fulfill({ status: 500 }));
    await page.setViewportSize({ height: 225, width: 640 });
    const boryaTrigger = page.getByRole("button", { name: borya });
    await boryaTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await boryaTrigger.click();
    const alert = panel.getByRole("alert");
    await expect(alert).toHaveText("Unable to load the preview.");
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(alert).toBeInViewport({ ratio: 1 });
    const alertMetrics = await alert.evaluate((el) => ({
      clientHeight: el.clientHeight,
      clientWidth: el.clientWidth,
      scrollHeight: el.scrollHeight,
      scrollWidth: el.scrollWidth,
    }));
    expect(alertMetrics.clientWidth).toBeGreaterThan(180);
    expect(alertMetrics.scrollWidth).toBeLessThanOrEqual(
      alertMetrics.clientWidth
    );
    expect(alertMetrics.scrollHeight).toBeLessThanOrEqual(
      alertMetrics.clientHeight
    );
  });

  test("shows a delayed loading status while a slow remote image loads and clears it on decode", async ({
    page,
  }) => {
    const { promise: responseGate, resolve: releaseResponse } =
      Promise.withResolvers<undefined>();
    const { promise: boryaGate, resolve: releaseBorya } =
      Promise.withResolvers<undefined>();

    await page.route(
      "https://voomy.tv/opengraph-image?locale=en",
      async (route) => {
        await responseGate;
        await route.fulfill({
          body: remotePreviewSvgs[route.request().url()] ?? "",
          contentType: "image/svg+xml",
          status: 200,
        });
      }
    );
    await page.route("**/borya.jpg", async (route) => {
      await boryaGate;
      await route.continue();
    });

    const panel = page.getByRole("dialog");
    const voomyTrigger = page.getByRole("button", { name: voomy });
    await voomyTrigger.evaluate((el) =>
      window.scrollBy(
        0,
        el.getBoundingClientRect().top - window.innerHeight * 0.75
      )
    );
    await voomyTrigger.click();
    await expect(panel).toHaveAccessibleName(voomy);

    const status = panel.getByRole("status");
    await expect(status).toHaveCount(1);
    await expect(status).toHaveText("Loading preview…");
    await expect(panel).toHaveCSS("width", "576px");
    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(
      await status.evaluate((el) => getComputedStyle(el).backgroundColor)
    ).not.toBe("rgba(0, 0, 0, 0)");
    expect(
      await panel.evaluate((el) => el.scrollHeight - el.clientHeight)
    ).toBe(0);

    releaseResponse(undefined);
    const voomyImage = panel.getByRole("img", {
      name: "voomy creator platform card",
    });
    await voomyImage.evaluate((img: HTMLImageElement) => img.decode());
    await expect(status).toHaveText("");
    await expect(panel).toHaveCSS("width", "576px");
    await expect(panel).toBeInViewport({ ratio: 1 });

    await page.setViewportSize({ height: 240, width: 240 });
    const boryaTrigger = page.getByRole("button", { name: borya });
    await boryaTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await boryaTrigger.click();
    await expect(panel).toHaveAccessibleName(borya);
    await expect(status).toHaveText("Loading preview…");
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(status).toBeInViewport({ ratio: 1 });
    const tinyStatusMetrics = await status.evaluate((el) => ({
      backgroundColor: getComputedStyle(el).backgroundColor,
      clientWidth: el.clientWidth,
      lineHeight: getComputedStyle(el).lineHeight,
      scrollWidth: el.scrollWidth,
    }));
    expect(tinyStatusMetrics.backgroundColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(tinyStatusMetrics.lineHeight).toBe("20px");
    expect(tinyStatusMetrics.scrollWidth).toBeLessThanOrEqual(
      tinyStatusMetrics.clientWidth
    );

    await page.setViewportSize({ height: 660, width: 320 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await boryaTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(panel).toBeInViewport({ ratio: 1 });
    await expect(status).toBeInViewport({ ratio: 1 });
    const scaledMetrics = await Promise.all([
      panel.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { left: rect.left, right: rect.right };
      }),
      status.evaluate((el) => getComputedStyle(el).lineHeight),
    ]);
    expect(scaledMetrics[0].left).toBeGreaterThanOrEqual(0);
    expect(scaledMetrics[0].right).toBeLessThanOrEqual(320);
    expect(scaledMetrics[1]).toBe("20px");

    await page.evaluate(() => {
      document.documentElement.style.fontSize = "10px";
    });
    await boryaTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const smallRootMetrics = await Promise.all([
      panel.evaluate((el) => el.getBoundingClientRect().width),
      status.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        lineHeight: getComputedStyle(el).lineHeight,
      })),
    ]);
    expect(smallRootMetrics[0]).toBeGreaterThanOrEqual(176);
    expect(smallRootMetrics[1].lineHeight).toBe("20px");
    expect(smallRootMetrics[1].height).toBeLessThanOrEqual(40);

    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
    await page.setViewportSize({ height: 200, width: 160 });
    await boryaTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const narrowWrapMetrics = await panel.evaluate((el) => {
      const output = el.querySelector("output");
      if (!output) {
        throw new Error("Missing loading output");
      }
      const panelRect = el.getBoundingClientRect();
      const outputRect = output.getBoundingClientRect();
      return {
        outputTop: outputRect.top,
        panelInnerTop: panelRect.top + el.clientTop,
      };
    });
    expect(narrowWrapMetrics.outputTop).toBeGreaterThanOrEqual(
      narrowWrapMetrics.panelInnerTop - 0.5
    );

    await page.setViewportSize({ height: 660, width: 320 });
    await boryaTrigger.evaluate((el) => el.scrollIntoView({ block: "center" }));

    releaseBorya(undefined);
    const boryaImage = panel.getByRole("img", { name: borya });
    await boryaImage.evaluate((img: HTMLImageElement) => img.decode());
    await expect(status).toHaveText("");
    await expect(panel).toBeInViewport({ ratio: 1 });
  });

  test("opens mobile image previews without an initial position jump and keeps trailing punctuation attached", async ({
    page,
  }) => {
    await page.route(
      /^https:\/\/(?:raw\.githubusercontent\.com|voomy\.tv)\//u,
      async (route) => {
        const body = remotePreviewSvgs[route.request().url()];
        if (!body) {
          await route.abort();
          return;
        }
        await route.fulfill({
          body,
          contentType: "image/svg+xml",
          status: 200,
        });
      }
    );

    const measureOpeningJump = async (
      viewport: { height: number; width: number },
      offsetRatio: number
    ) => {
      await page.setViewportSize(viewport);
      const voomyTrigger = page.getByRole("button", { name: voomy });
      await voomyTrigger.evaluate((el, ratio) => {
        window.scrollBy(
          0,
          el.getBoundingClientRect().top - window.innerHeight * ratio
        );
      }, offsetRatio);
      await page.evaluate(() => {
        const samples: { left: number; top: number }[] = [];
        (
          window as unknown as {
            __previewRectSamples?: { left: number; top: number }[];
          }
        ).__previewRectSamples = samples;
        const observer = new MutationObserver(() => {
          const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
          if (dialog) {
            const rect = dialog.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              samples.push({ left: rect.left, top: rect.top });
            }
          }
        });
        observer.observe(document.body, {
          attributes: true,
          childList: true,
          subtree: true,
        });
        (
          window as unknown as { __previewObserver?: MutationObserver }
        ).__previewObserver = observer;
      });
      await voomyTrigger.click();
      const panel = page.getByRole("dialog", { name: voomy });
      await expect(panel).toBeVisible();
      await panel
        .getByRole("img", { name: "voomy creator platform card" })
        .evaluate((img: HTMLImageElement) => img.decode());
      const metrics = await page.evaluate(() => {
        const win = window as unknown as {
          __previewObserver?: MutationObserver;
          __previewRectSamples?: { left: number; top: number }[];
        };
        win.__previewObserver?.disconnect();
        const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
        const rect = dialog?.getBoundingClientRect();
        const settled = {
          left: rect?.left ?? Number.NaN,
          top: rect?.top ?? Number.NaN,
        };
        const first = (win.__previewRectSamples ?? []).find(
          (sample) => sample.left !== 0 || sample.top !== 0
        );
        if (!first) {
          throw new Error("No opening position sample was captured");
        }
        return { first, settled };
      });
      await page.keyboard.press("Escape");
      return metrics;
    };

    const portraitJump = await measureOpeningJump(
      { height: 660, width: 390 },
      0.55
    );
    expect(portraitJump.first.top).toBeGreaterThanOrEqual(0);
    expect(
      Math.abs(portraitJump.first.top - portraitJump.settled.top)
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(portraitJump.first.left - portraitJump.settled.left)
    ).toBeLessThanOrEqual(2);

    const shortJump = await measureOpeningJump(
      { height: 260, width: 1280 },
      0.5
    );
    expect(shortJump.first.top).toBeGreaterThanOrEqual(0);
    expect(
      Math.abs(shortJump.first.top - shortJump.settled.top)
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(shortJump.first.left - shortJump.settled.left)
    ).toBeLessThanOrEqual(2);

    await page.setViewportSize({ height: 844, width: 440 });
    const shortTrigger = page.getByRole("button", { name: shortLatency });
    await expect(shortTrigger.locator("xpath=ancestor::p")).toMatchAriaSnapshot(
      '- button "800 ms to 150 ms"\n- text: "."'
    );
    const shortPunctuation = await shortTrigger.evaluate((el) => {
      const paragraph = el.closest("p");
      if (!paragraph) {
        throw new Error("Missing parent paragraph");
      }
      return {
        afterContent: getComputedStyle(el, "::after").content,
        buttonBottom: el.getBoundingClientRect().bottom,
        paragraphBottom: paragraph.getBoundingClientRect().bottom,
      };
    });
    expect(shortPunctuation.afterContent).toContain(".");
    expect(
      shortPunctuation.paragraphBottom - shortPunctuation.buttonBottom
    ).toBeLessThan(8);

    await page.setViewportSize({ height: 844, width: 320 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    const boryaTrigger = page.getByRole("button", { name: borya });
    await expect(boryaTrigger.locator("xpath=ancestor::p")).toMatchAriaSnapshot(
      '- button "Borya the Welsh Corgi"\n- text: ", voomy’s third founder."'
    );
    const boryaPunctuation = await boryaTrigger.evaluate((el) => {
      const item = el.closest("li");
      const index = item?.querySelector(":scope > span");
      if (!index) {
        throw new Error("Missing interest index");
      }
      return {
        afterContent: getComputedStyle(el, "::after").content,
        buttonTop: el.getBoundingClientRect().top,
        indexTop: index.getBoundingClientRect().top,
      };
    });
    expect(boryaPunctuation.afterContent).toContain(",");
    expect(
      Math.abs(boryaPunctuation.indexTop - boryaPunctuation.buttonTop)
    ).toBeLessThanOrEqual(8);
  });
});
