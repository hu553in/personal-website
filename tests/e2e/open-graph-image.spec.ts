import { expect, test } from "playwright/test";

for (const scenario of [
  { height: 720, width: 1280 },
  { height: 844, width: 390 },
  { height: 844, rootFontSize: "10px", width: 320 },
  { height: 844, rootFontSize: "32px", width: 480 },
] as const) {
  const label =
    "rootFontSize" in scenario
      ? `${String(scenario.width)}px (${scenario.rootFontSize} root)`
      : `${String(scenario.width)}px`;

  test(`keeps the previous preview frame and form position stable while slow edits load at ${label}`, async ({
    page,
  }) => {
    await page.setViewportSize({
      height: scenario.height,
      width: scenario.width,
    });
    const { promise: updateGate, resolve: releaseUpdate } =
      Promise.withResolvers<undefined>();

    await page.route("**/open-graph-image/image.png?*", async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.get("title") === "Slow edit") {
        await updateGate;
      }
      await route.continue();
    });

    await page.goto("/open-graph-image");
    await page.evaluate(() => document.fonts.ready);
    if ("rootFontSize" in scenario) {
      await page.evaluate((fontSize) => {
        document.documentElement.style.fontSize = fontSize;
      }, scenario.rootFontSize);
    }

    const preview = page.getByRole("img");
    await preview.evaluate((img: HTMLImageElement) => img.decode());
    const status = page.getByRole("status");
    await expect(status).toHaveText("");

    const figureClip = await page.locator("figure").evaluate((figure) => {
      const img = figure.querySelector("img");
      if (!img) {
        throw new Error("Missing preview image");
      }
      const figureRect = figure.getBoundingClientRect();
      const borderBottom = Number(
        getComputedStyle(figure).borderBottomWidth.replace(/px$/u, "")
      );
      const imgRect = img.getBoundingClientRect();
      return {
        imgBottom: imgRect.bottom,
        innerBottom: figureRect.bottom - borderBottom,
      };
    });
    expect(figureClip.imgBottom).toBeLessThanOrEqual(
      figureClip.innerBottom + 0.25
    );

    const idleSpacing = await page.evaluate(() => {
      const section = document.querySelector("section");
      const metaLine = document.querySelector("section .mono-meta");
      if (!section || !metaLine) {
        throw new Error("Missing preview section or metadata line");
      }
      const sectionRect = section.getBoundingClientRect();
      const metaRect = metaLine.getBoundingClientRect();
      const download = document.querySelector('a[href*="download=1"]');
      if (!download) {
        throw new Error("Missing download link");
      }
      const paddingBottom = Number(
        getComputedStyle(section).paddingBottom.replace(/px$/u, "")
      );
      return {
        belowMeta: sectionRect.bottom - metaRect.bottom,
        downloadTop: download.getBoundingClientRect().top,
        metaTop: metaRect.top,
        paddingBottom,
      };
    });
    expect(idleSpacing.belowMeta).toBeCloseTo(idleSpacing.paddingBottom, 0);
    if (scenario.width >= 384) {
      expect(
        Math.abs(idleSpacing.downloadTop - idleSpacing.metaTop)
      ).toBeLessThanOrEqual(4);
    }

    const titleInput = page.getByLabel("title");
    const documentTop = () =>
      titleInput.evaluate(
        (el) => el.getBoundingClientRect().top + window.scrollY
      );
    const initialTop = await documentTop();

    await titleInput.fill("Slow edit");
    await expect(status).toHaveText("Updating preview…");
    await expect(page.locator('img[aria-hidden="true"]')).toBeVisible();
    expect(await documentTop()).toBeCloseTo(initialTop, 1);

    const slowLayout = await page.evaluate(() => {
      const section = document.querySelector("section");
      const metaLine = document.querySelector("section .mono-meta");
      const output = document.querySelector("output");
      if (!section || !metaLine || !output) {
        throw new Error("Missing preview elements");
      }
      return {
        metaTop: metaLine.getBoundingClientRect().top,
        outputBottom: output.getBoundingClientRect().bottom,
        outputTop: output.getBoundingClientRect().top,
        sectionBottom: section.getBoundingClientRect().bottom,
      };
    });
    expect(slowLayout.outputBottom).toBeLessThanOrEqual(
      slowLayout.sectionBottom - 4
    );
    if (scenario.width >= 1280) {
      expect(
        Math.abs(slowLayout.outputTop - slowLayout.metaTop)
      ).toBeLessThanOrEqual(0.5);
    }

    releaseUpdate(undefined);
    await expect(status).toHaveText("");
    await expect(page.locator('img[aria-hidden="true"]')).toHaveCount(0);
    await preview.evaluate((img: HTMLImageElement) => img.decode());
    expect(await documentTop()).toBeCloseTo(initialTop, 1);
  });
}

test("hides a failed preview image instead of letting long alt text expand the figure at 320px (32px root)", async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 320 });
  await page.route("**/open-graph-image/image.png?*", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("title")?.startsWith("AAAA")) {
      await route.fulfill({ status: 500 });
      return;
    }
    await route.continue();
  });

  await page.goto("/open-graph-image");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });

  await page.getByRole("img").evaluate((img: HTMLImageElement) => img.decode());
  const initialFigureHeight = await page
    .locator("figure")
    .evaluate((el) => el.getBoundingClientRect().height);
  const titleInput = page.getByLabel("title");
  const initialTitleTop = await titleInput.evaluate(
    (el) => el.getBoundingClientRect().top + window.scrollY
  );

  await titleInput.fill("A".repeat(120));
  const descriptionInput = page.getByLabel("description");
  await descriptionInput.fill("B".repeat(230));

  await expect(page.locator("section").getByRole("alert")).toContainText(
    "Unable to load the preview."
  );
  await expect(page.locator("figure img")).toHaveCount(0);

  const errorFigureHeight = await page
    .locator("figure")
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(errorFigureHeight).toBeCloseTo(initialFigureHeight, 0);
  const errorTitleTop = await titleInput.evaluate(
    (el) => el.getBoundingClientRect().top + window.scrollY
  );
  expect(errorTitleTop).toBeCloseTo(initialTitleTop, 1);
});
