import { expect, test } from "playwright/test";

const shortLatency = "800 ms to 150 ms";
const longLatency = "15 seconds to 500 ms";
const borya = "Borya the Welsh Corgi";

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
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(panel).toHaveCount(0);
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
  await expect(panel).toMatchAriaSnapshot(
    '- dialog "15 seconds to 500 ms": before 15 s after 500 ms'
  );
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
