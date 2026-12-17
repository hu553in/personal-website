import { expect, test } from "playwright/test";

const inspectCanvasRegions = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext("2d");
  if (!context || canvas.width === 0 || canvas.height === 0) {
    return { brightPixels: 0, centerAlpha: 0, cornerAlpha: 0 };
  }

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let brightPixels = 0;
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3] ?? 0;
    if (alpha > 100) {
      const red = data[index] ?? 0;
      const green = data[index + 1] ?? 0;
      const blue = data[index + 2] ?? 0;
      if (red + green + blue > 120) {
        brightPixels += 1;
      }
    }
  }

  const centerOffset =
    (Math.floor(canvas.height * 0.45) * canvas.width +
      Math.floor(canvas.width * 0.5)) *
    4;
  const cornerOffset = (4 * canvas.width + 4) * 4;

  return {
    brightPixels,
    centerAlpha: data[centerOffset + 3] ?? 0,
    cornerAlpha: data[cornerOffset + 3] ?? 0,
  };
};

test.describe("hero ASCII lens with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("hover paints a whole-cell ASCII trail that cools down, and toggle sweeps to full-frame ASCII", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const canvas = page.locator("canvas[data-ascii-state]");
    const asciiToggle = page.getByRole("button", { name: "ASCII mode" });
    const registryLink = page.locator('a[href="/registry#ascii-media"]');
    const heroBox = await page.locator("main img").first().boundingBox();
    expect(heroBox).not.toBeNull();

    await expect(canvas).toHaveAttribute("data-ascii-state", "hidden");
    await expect(canvas).toHaveCSS("opacity", "0");
    await expect(asciiToggle).toHaveAttribute("aria-pressed", "false");
    await expect(registryLink).toBeHidden();

    // Sweep across the eclipse center: painted cells near the pointer, transparent far corner.
    await page.mouse.move(
      (heroBox?.x ?? 0) + (heroBox?.width ?? 0) * 0.35,
      (heroBox?.y ?? 0) + (heroBox?.height ?? 0) * 0.45
    );
    await page.mouse.move(
      (heroBox?.x ?? 0) + (heroBox?.width ?? 0) * 0.5,
      (heroBox?.y ?? 0) + (heroBox?.height ?? 0) * 0.45,
      { steps: 6 }
    );

    await expect(canvas).toHaveAttribute("data-ascii-state", "lens");
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveCSS("opacity", "1");
    await expect
      .poll(async () => {
        const metrics = await canvas.evaluate(inspectCanvasRegions);
        return {
          brightEnough: metrics.brightPixels > 150,
          centerOpaque: metrics.centerAlpha > 200,
          cornerClear: metrics.cornerAlpha === 0,
        };
      })
      .toEqual({
        brightEnough: true,
        centerOpaque: true,
        cornerClear: true,
      });

    // Hero dimensions never shift while the lens is active.
    const duringLensBox = await page.locator("main img").first().boundingBox();
    expect(duringLensBox?.height).toBe(heroBox?.height);

    // Moving onto the toggle stops stamping and lets the trail dissolve cleanly back to hidden.
    await asciiToggle.hover();
    await expect(canvas).toHaveAttribute("data-ascii-state", "hidden");

    // Clicking pins full-frame ASCII via a cellular reveal wave covering even the far corner.
    await asciiToggle.click();
    await expect(asciiToggle).toHaveAttribute("aria-pressed", "true");
    await expect(registryLink).toBeVisible();
    await expect(canvas).toHaveAttribute("data-ascii-state", "full");
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveCSS("opacity", "1");
    const fullMetrics = await canvas.evaluate(inspectCanvasRegions);
    expect(fullMetrics.brightPixels).toBeGreaterThan(200);
    expect(fullMetrics.cornerAlpha).toBe(255);

    // Clicking again collapses the wave cleanly back to hidden.
    await asciiToggle.click();
    await expect(asciiToggle).toHaveAttribute("aria-pressed", "false");
    await expect(registryLink).toBeHidden();
    await expect(canvas).toHaveAttribute("data-ascii-state", "hidden");
    await expect(canvas).toHaveCSS("opacity", "0");
  });
});

test.describe("hero ASCII mode under reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("disables hover lens and snaps full ASCII from the static poster on toggle", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const canvas = page.locator("canvas[data-ascii-state]");
    const asciiToggle = page.getByRole("button", { name: "ASCII mode" });
    const registryLink = page.locator('a[href="/registry#ascii-media"]');
    const heroBox = await page.locator("main img").first().boundingBox();
    expect(heroBox).not.toBeNull();

    await expect(registryLink).toBeHidden();
    await page.mouse.move(
      (heroBox?.x ?? 0) + (heroBox?.width ?? 0) * 0.5,
      (heroBox?.y ?? 0) + (heroBox?.height ?? 0) * 0.45
    );
    await expect(canvas).toHaveAttribute("data-ascii-state", "hidden");
    await expect(page.getByRole("button", { name: /animation/u })).toHaveCount(
      0
    );

    await asciiToggle.click();
    await expect(asciiToggle).toHaveAttribute("aria-pressed", "true");
    await expect(registryLink).toBeVisible();
    await expect(canvas).toHaveAttribute("data-ascii-state", "full");
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveCSS("opacity", "1");
    const fullMetrics = await canvas.evaluate(inspectCanvasRegions);
    expect(fullMetrics.brightPixels).toBeGreaterThan(200);
    expect(fullMetrics.cornerAlpha).toBe(255);
  });
});

test.describe("hero ASCII touch controls", () => {
  test.use({
    hasTouch: true,
    reducedMotion: "no-preference",
    viewport: { height: 780, width: 390 },
  });

  test("tapping ASCII mode toggles full-frame ASCII cleanly alongside playback control", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const canvas = page.locator("canvas[data-ascii-state]");
    const asciiToggle = page.getByRole("button", { name: "ASCII mode" });
    const playback = page.getByRole("button", { name: /animation/u });

    const [asciiBox, playbackBox] = await Promise.all([
      asciiToggle.boundingBox(),
      playback.boundingBox(),
    ]);
    expect(asciiBox).not.toBeNull();
    expect(playbackBox).not.toBeNull();
    expect((asciiBox?.x ?? 0) + (asciiBox?.width ?? 0)).toBeLessThanOrEqual(
      playbackBox?.x ?? 0
    );

    await asciiToggle.tap();
    await expect(asciiToggle).toHaveAttribute("aria-pressed", "true");
    await expect(canvas).toHaveAttribute("data-ascii-state", "full");
    const fullMetrics = await canvas.evaluate(inspectCanvasRegions);
    expect(fullMetrics.brightPixels).toBeGreaterThan(100);
    expect(fullMetrics.cornerAlpha).toBe(255);
  });
});
