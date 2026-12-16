import { expect, test } from "playwright/test";
import type { Locator, Page } from "playwright/test";

type Rect = Readonly<{
  bottom: number;
  left: number;
  right: number;
  top: number;
}>;

type DotInspection = Readonly<{
  clipRect: Rect;
  dotDisplay: string;
  dotOpacity: number;
  dotRect: Rect;
  dotVisibility: string;
  itemRect: Rect;
  itemText: string;
  overflowX: string;
  overflowY: string;
  prevRect: Rect;
  prevText: string;
}>;

const inspectMetaLineDots = (page: Page) =>
  page.evaluate((): DotInspection[] => {
    const results: DotInspection[] = [];
    for (const metaLine of document.querySelectorAll(".mono-meta")) {
      const style = getComputedStyle(metaLine);
      const clip = metaLine.getBoundingClientRect().toJSON() as Rect;

      for (const child of metaLine.children) {
        const dot = child.querySelector(':scope > span[aria-hidden="true"]');
        const prev = child.previousElementSibling;
        if (dot?.textContent !== "·" || !prev) {
          continue;
        }

        const dotStyle = getComputedStyle(dot);
        results.push({
          clipRect: clip,
          dotDisplay: dotStyle.display,
          dotOpacity: Number(dotStyle.opacity),
          dotRect: dot.getBoundingClientRect().toJSON() as Rect,
          dotVisibility: dotStyle.visibility,
          itemRect: child.getBoundingClientRect().toJSON() as Rect,
          itemText: child.textContent.replace(/^·/u, "").trim(),
          overflowX: style.overflowX,
          overflowY: style.overflowY,
          prevRect: prev.getBoundingClientRect().toJSON() as Rect,
          prevText: prev.textContent.replace(/^·/u, "").trim(),
        });
      }
    }

    return results;
  });

const assertAllMetaLineDotsValid = async (page: Page) => {
  const dots = await inspectMetaLineDots(page);
  expect(dots.length).toBeGreaterThan(0);

  for (const dot of dots) {
    expect(dot.overflowX).toBe("clip");
    expect(dot.overflowY).toBe("visible");

    const wrappedToNewLine = dot.itemRect.top > dot.prevRect.top + 1;
    if (wrappedToNewLine) {
      expect(
        dot.dotRect.right,
        `wrapped dot before "${dot.itemText}" should lie left of clip box`
      ).toBeLessThanOrEqual(dot.clipRect.left);
    } else {
      expect(
        dot.dotDisplay,
        `same-line dot before "${dot.itemText}" should be displayed`
      ).not.toBe("none");
      expect(
        dot.dotVisibility,
        `same-line dot before "${dot.itemText}" should be visible`
      ).toBe("visible");
      expect(
        dot.dotOpacity,
        `same-line dot before "${dot.itemText}" should be opaque`
      ).toBeGreaterThan(0);
      expect(
        dot.dotRect.left,
        `same-line dot before "${dot.itemText}" should lie inside clip box left edge`
      ).toBeGreaterThanOrEqual(dot.clipRect.left);
      expect(
        dot.dotRect.right,
        `same-line dot before "${dot.itemText}" should lie inside clip box right edge`
      ).toBeLessThanOrEqual(dot.clipRect.right);
      expect(
        dot.dotRect.left,
        `same-line dot before "${dot.itemText}" should sit right of "${dot.prevText}"`
      ).toBeGreaterThanOrEqual(dot.prevRect.right - 0.5);
      expect(
        dot.dotRect.right,
        `same-line dot before "${dot.itemText}" should sit left of "${dot.itemText}"`
      ).toBeLessThanOrEqual(dot.itemRect.left + 0.5);
    }
  }
};

const getItemMetrics = (locator: Locator) =>
  locator.evaluate((el) => {
    const item = el.closest(".mono-meta > span");
    const meta = item?.parentElement;
    if (!item || !meta) {
      throw new Error("Expected element inside a MetaLine item");
    }

    const dot = item.querySelector(':scope > span[aria-hidden="true"]');
    const textRange = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const textNode = walker.nextNode();
    if (!textNode) {
      throw new Error("Expected text node inside MetaLine value");
    }
    textRange.selectNodeContents(textNode);

    let dotTextBox: Rect | null = null;
    if (dot?.firstChild) {
      const dotRange = document.createRange();
      dotRange.selectNodeContents(dot.firstChild);
      dotTextBox = dotRange.getBoundingClientRect().toJSON() as Rect;
    }

    return {
      dotRect: dot ? (dot.getBoundingClientRect().toJSON() as Rect) : null,
      dotTextRect: dotTextBox,
      elRect: el.getBoundingClientRect().toJSON() as Rect,
      metaRect: meta.getBoundingClientRect().toJSON() as Rect,
      textRect: textRange.getBoundingClientRect().toJSON() as Rect,
    };
  });

const getOuterGroupMetrics = (locator: Locator) =>
  locator.evaluate((el) => {
    const innerMeta = el.closest(".mono-meta");
    const outerItem = innerMeta?.parentElement;
    const outerMeta = outerItem?.parentElement;
    if (!innerMeta || !outerItem || !outerMeta) {
      throw new Error("Expected element inside a nested MetaLine");
    }

    const outerDot = outerItem.querySelector(
      ':scope > span[aria-hidden="true"]'
    );

    return {
      outerDotRect: outerDot
        ? (outerDot.getBoundingClientRect().toJSON() as Rect)
        : null,
      outerMetaRect: outerMeta.getBoundingClientRect().toJSON() as Rect,
    };
  });

const getTextRect = (locator: Locator) =>
  locator.evaluate((el): Rect => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const textNode = walker.nextNode();
    if (!textNode) {
      throw new Error("Expected text node inside element");
    }
    const range = document.createRange();
    range.selectNodeContents(textNode);
    const rect = range.getBoundingClientRect();
    return {
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      top: rect.top,
    };
  });

const assertFocusRingInsideMetaLine = async (
  page: Page,
  browserName: string,
  previousFocusable: Locator,
  target: Locator
) => {
  await previousFocusable.focus();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(target).toBeFocused();

  const focusMetrics = await target.evaluate((el) => {
    let outermostMeta: Element | null = null;
    for (let cursor = el.parentElement; cursor; cursor = cursor.parentElement) {
      if (cursor.matches(".mono-meta")) {
        outermostMeta = cursor;
      }
    }
    if (!outermostMeta) {
      throw new Error("Expected focused element inside MetaLine");
    }

    const style = getComputedStyle(el);
    const outlineWidth = Number(style.outlineWidth.replace(/px$/u, ""));
    const outlineOffset = Number(style.outlineOffset.replace(/px$/u, ""));
    const rect = el.getBoundingClientRect();
    const clipAncestors: {
      bottom: number;
      left: number;
      overflowX: string;
      overflowY: string;
      right: number;
      top: number;
    }[] = [];

    for (let cursor = el.parentElement; cursor; cursor = cursor.parentElement) {
      const ancestorStyle = getComputedStyle(cursor);
      const clipsX = ancestorStyle.overflowX !== "visible";
      const clipsY = ancestorStyle.overflowY !== "visible";
      if (clipsX || clipsY) {
        const ancestorRect = cursor.getBoundingClientRect();
        clipAncestors.push({
          bottom: ancestorRect.bottom,
          left: ancestorRect.left,
          overflowX: ancestorStyle.overflowX,
          overflowY: ancestorStyle.overflowY,
          right: ancestorRect.right,
          top: ancestorRect.top,
        });
      }
      if (cursor === outermostMeta) {
        break;
      }
    }

    return {
      clipAncestors,
      elBottom: rect.bottom,
      elLeft: rect.left,
      elRight: rect.right,
      elTop: rect.top,
      outlineExtent: outlineWidth + outlineOffset,
      outlineStyle: style.outlineStyle,
    };
  });

  expect(focusMetrics.outlineStyle).not.toBe("none");
  expect(focusMetrics.outlineExtent).toBeGreaterThanOrEqual(4);
  expect(focusMetrics.clipAncestors.length).toBeGreaterThan(0);

  for (const ancestor of focusMetrics.clipAncestors) {
    if (ancestor.overflowX !== "visible") {
      expect(
        focusMetrics.elLeft - focusMetrics.outlineExtent
      ).toBeGreaterThanOrEqual(ancestor.left);
      expect(
        focusMetrics.elRight + focusMetrics.outlineExtent
      ).toBeLessThanOrEqual(ancestor.right);
    }
    if (ancestor.overflowY !== "visible") {
      expect(
        focusMetrics.elTop - focusMetrics.outlineExtent
      ).toBeGreaterThanOrEqual(ancestor.top);
      expect(
        focusMetrics.elBottom + focusMetrics.outlineExtent
      ).toBeLessThanOrEqual(ancestor.bottom);
    }
  }
};

test("clips wrapped middots, keeps same-line middots visible, and preserves focus rings at 320px on /", async ({
  browserName,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 320 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);

  const voomyRole = page
    .locator("#projects")
    .getByText("independent product", { exact: true });
  const voomyWebsite = page.getByRole("link", { name: "voomy website" });
  const voomyPreview = page.getByRole("button", { name: "voomy preview" });

  const [roleMetrics, websiteMetrics, previewMetrics] = await Promise.all([
    getItemMetrics(voomyRole),
    getItemMetrics(voomyWebsite),
    getItemMetrics(voomyPreview),
  ]);

  expect(
    Math.abs(websiteMetrics.elRect.top - roleMetrics.elRect.top)
  ).toBeLessThanOrEqual(1);
  expect(previewMetrics.elRect.top).toBeGreaterThan(roleMetrics.elRect.bottom);
  expect(
    Math.abs(previewMetrics.elRect.left - roleMetrics.elRect.left)
  ).toBeLessThanOrEqual(1);

  expect(websiteMetrics.dotRect).not.toBeNull();
  expect(websiteMetrics.dotRect?.left).toBeGreaterThanOrEqual(
    websiteMetrics.metaRect.left
  );
  expect(websiteMetrics.dotRect?.right).toBeLessThanOrEqual(
    websiteMetrics.metaRect.right
  );

  expect(previewMetrics.dotRect).not.toBeNull();
  expect(previewMetrics.dotRect?.right).toBeLessThanOrEqual(
    previewMetrics.metaRect.left
  );

  await assertFocusRingInsideMetaLine(
    page,
    browserName,
    voomyWebsite,
    voomyPreview
  );

  const qicRole = page
    .locator("#work")
    .getByText("senior backend engineer", { exact: true });
  const qicPeriod = page
    .locator("#work")
    .getByText("since 2025", { exact: true });
  const qicSite = page.getByRole("link", { name: "qic.digital" });

  const [qicRoleMetrics, qicPeriodMetrics, qicSiteMetrics, qicOuterMetrics] =
    await Promise.all([
      getItemMetrics(qicRole),
      getItemMetrics(qicPeriod),
      getItemMetrics(qicSite),
      getOuterGroupMetrics(qicPeriod),
    ]);

  expect(qicPeriodMetrics.elRect.top).toBeGreaterThan(
    qicRoleMetrics.elRect.bottom
  );
  expect(
    Math.abs(qicPeriodMetrics.elRect.left - qicRoleMetrics.elRect.left)
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(qicSiteMetrics.elRect.top - qicPeriodMetrics.elRect.top)
  ).toBeLessThanOrEqual(1);

  expect(qicOuterMetrics.outerDotRect).not.toBeNull();
  expect(qicOuterMetrics.outerDotRect?.right).toBeLessThanOrEqual(
    qicOuterMetrics.outerMetaRect.left
  );

  expect(qicSiteMetrics.dotRect).not.toBeNull();
  expect(qicSiteMetrics.dotRect?.left).toBeGreaterThanOrEqual(
    qicSiteMetrics.metaRect.left
  );
  expect(qicSiteMetrics.dotRect?.right).toBeLessThanOrEqual(
    qicSiteMetrics.metaRect.right
  );

  await assertAllMetaLineDotsValid(page);

  const verticalRhythm = await page.evaluate(() => {
    const voomyHeading = [...document.querySelectorAll("#projects h3")].find(
      (el) => el.textContent === "voomy"
    );
    const voomyCard = voomyHeading?.parentElement?.parentElement;
    const voomyMeta = voomyHeading?.nextElementSibling;
    const voomyBody = voomyCard?.querySelector("p");
    const voomyMetaItems = voomyMeta
      ? [...voomyMeta.children].map((el) => el.getBoundingClientRect())
      : [];

    const compactHeading = document.querySelector("#projects h4");
    const compactCard = compactHeading?.parentElement?.parentElement;
    const compactMeta = compactHeading?.nextElementSibling;
    const compactBody = compactCard?.querySelector("p");

    if (
      !voomyHeading ||
      !voomyMeta ||
      !voomyBody ||
      voomyMetaItems.length < 3 ||
      !compactHeading ||
      !compactMeta ||
      !compactBody
    ) {
      throw new Error("Missing project layout nodes");
    }

    const [voomyFirstLine, , voomyWrappedLine] = voomyMetaItems;
    if (!voomyFirstLine || !voomyWrappedLine) {
      throw new Error("Missing voomy MetaLine items");
    }

    return {
      compactMetaToBody:
        compactBody.getBoundingClientRect().top -
        compactMeta.getBoundingClientRect().bottom,
      compactTitleToMeta:
        compactMeta.getBoundingClientRect().top -
        compactHeading.getBoundingClientRect().bottom,
      voomyMetaToBody:
        voomyBody.getBoundingClientRect().top -
        voomyMeta.getBoundingClientRect().bottom,
      voomyMetaWrap: voomyWrappedLine.top - voomyFirstLine.bottom,
      voomyTitleToMeta:
        voomyMeta.getBoundingClientRect().top -
        voomyHeading.getBoundingClientRect().bottom,
    };
  });

  expect(verticalRhythm.voomyMetaWrap).toBeLessThan(
    verticalRhythm.voomyTitleToMeta
  );
  expect(verticalRhythm.voomyTitleToMeta).toBeLessThan(
    verticalRhythm.voomyMetaToBody
  );
  expect(verticalRhythm.compactTitleToMeta).toBeLessThan(
    verticalRhythm.compactMetaToBody
  );
});

test("keeps single-line metadata, middots, and h3 baseline alignment intact at 1280px on /", async ({
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 1280 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);

  const voomyH3 = page.getByRole("heading", { level: 3, name: "voomy" });
  const voomyRole = page
    .locator("#projects")
    .getByText("independent product", { exact: true });
  const voomyWebsite = page.getByRole("link", { name: "voomy website" });
  const voomyPreview = page.getByRole("button", { name: "voomy preview" });

  const [voomyH3Rect, roleMetrics, websiteMetrics, previewMetrics] =
    await Promise.all([
      getTextRect(voomyH3),
      getItemMetrics(voomyRole),
      getItemMetrics(voomyWebsite),
      getItemMetrics(voomyPreview),
    ]);

  expect(
    Math.abs(websiteMetrics.textRect.top - roleMetrics.textRect.top)
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(previewMetrics.textRect.top - roleMetrics.textRect.top)
  ).toBeLessThanOrEqual(0.5);
  expect(websiteMetrics.elRect.left).toBeGreaterThan(roleMetrics.elRect.right);
  expect(previewMetrics.elRect.left).toBeGreaterThan(
    websiteMetrics.elRect.right
  );

  for (const metrics of [websiteMetrics, previewMetrics]) {
    expect(metrics.dotRect).not.toBeNull();
    expect(metrics.dotRect?.left).toBeGreaterThanOrEqual(metrics.metaRect.left);
    expect(metrics.dotRect?.right).toBeLessThanOrEqual(metrics.metaRect.right);
    expect(metrics.dotTextRect).not.toBeNull();
    expect(
      Math.abs((metrics.dotTextRect?.top ?? 0) - metrics.textRect.top)
    ).toBeLessThanOrEqual(0.5);
  }

  const resumeH3 = page.getByRole("heading", { level: 3, name: "résumé" });
  const resumePdf = page.getByRole("link", { name: "résumé pdf" });
  const qicH3 = page.getByRole("heading", {
    level: 3,
    name: "QIC digital hub",
  });
  const qicRole = page
    .locator("#work")
    .getByText("senior backend engineer", { exact: true });
  const qicPeriod = page
    .locator("#work")
    .getByText("since 2025", { exact: true });
  const qicSite = page.getByRole("link", { name: "qic.digital" });

  const [
    resumeH3Rect,
    resumePdfRect,
    qicH3Rect,
    qicRoleMetrics,
    qicPeriodMetrics,
    qicSiteMetrics,
    qicOuterMetrics,
  ] = await Promise.all([
    getTextRect(resumeH3),
    getTextRect(resumePdf),
    getTextRect(qicH3),
    getItemMetrics(qicRole),
    getItemMetrics(qicPeriod),
    getItemMetrics(qicSite),
    getOuterGroupMetrics(qicPeriod),
  ]);

  expect(
    Math.abs(qicPeriodMetrics.textRect.top - qicRoleMetrics.textRect.top)
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(qicSiteMetrics.textRect.top - qicRoleMetrics.textRect.top)
  ).toBeLessThanOrEqual(0.5);
  expect(qicPeriodMetrics.elRect.left).toBeGreaterThan(
    qicRoleMetrics.elRect.right
  );
  expect(qicSiteMetrics.elRect.left).toBeGreaterThan(
    qicPeriodMetrics.elRect.right
  );

  expect(qicOuterMetrics.outerDotRect).not.toBeNull();
  expect(qicOuterMetrics.outerDotRect?.left).toBeGreaterThanOrEqual(
    qicOuterMetrics.outerMetaRect.left
  );
  expect(qicOuterMetrics.outerDotRect?.right).toBeLessThanOrEqual(
    qicOuterMetrics.outerMetaRect.right
  );

  expect(qicSiteMetrics.dotRect).not.toBeNull();
  expect(qicSiteMetrics.dotRect?.left).toBeGreaterThanOrEqual(
    qicSiteMetrics.metaRect.left
  );
  expect(qicSiteMetrics.dotRect?.right).toBeLessThanOrEqual(
    qicSiteMetrics.metaRect.right
  );

  const naturalBaselineOffset = resumePdfRect.top - resumeH3Rect.top;
  expect(
    Math.abs(
      qicRoleMetrics.textRect.top - qicH3Rect.top - naturalBaselineOffset
    )
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(roleMetrics.textRect.top - voomyH3Rect.top - naturalBaselineOffset)
  ).toBeLessThanOrEqual(0.5);

  await assertAllMetaLineDotsValid(page);
});

test("keeps nested download groups and middot clipping valid on /linkedin-cover-image and /open-graph-image", async ({
  browserName,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 320 });
  await page.goto("/linkedin-cover-image");
  await page.evaluate(() => document.fonts.ready);

  const previewFigure = page.getByRole("figure", {
    name: "LinkedIn cover image preview at 1584 by 396 pixels",
  });
  const previewFrame = await previewFigure.evaluate((figure) => {
    const svg = figure.querySelector("svg");
    if (!svg) {
      throw new Error("Missing LinkedIn cover SVG");
    }
    const figureRect = figure.getBoundingClientRect();
    const svgRect = svg.getBoundingClientRect();
    return {
      borderTopWidth: getComputedStyle(figure).borderTopWidth,
      insetLeft: svgRect.left - figureRect.left,
      insetTop: svgRect.top - figureRect.top,
    };
  });
  expect(previewFrame.borderTopWidth).toBe("1px");
  expect(previewFrame.insetTop).toBeGreaterThanOrEqual(0.5);
  expect(previewFrame.insetLeft).toBeGreaterThanOrEqual(0.5);

  const countBrightPreviewPixels = async () => {
    const png = await previewFigure.screenshot();
    const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
    return page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Unable to acquire 2d context");
      }
      context.drawImage(img, 0, 0);
      const startX = Math.floor(canvas.width * 0.25);
      const endX = Math.floor(canvas.width * 0.85);
      const startY = Math.floor(canvas.height * 0.15);
      const endY = Math.floor(canvas.height * 0.85);
      const { data } = context.getImageData(
        startX,
        startY,
        endX - startX,
        endY - startY
      );
      let bright = 0;
      for (let index = 0; index < data.length; index += 4) {
        if (
          (data[index] ?? 0) > 120 &&
          (data[index + 1] ?? 0) > 120 &&
          (data[index + 2] ?? 0) > 120
        ) {
          bright += 1;
        }
      }
      return bright;
    }, dataUrl);
  };
  expect(await countBrightPreviewPixels()).toBeGreaterThan(200);

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);

  const dimensions = page.getByText("1584 × 396 px", { exact: true });
  const download1x = page.getByRole("button", { name: "download 1x" });
  const download2x = page.getByRole("button", { name: "download 2x" });

  const [dimMetrics, d1Metrics, d2Metrics, outerMetrics] = await Promise.all([
    getItemMetrics(dimensions),
    getItemMetrics(download1x),
    getItemMetrics(download2x),
    getOuterGroupMetrics(download1x),
  ]);

  expect(d1Metrics.elRect.top).toBeGreaterThan(dimMetrics.elRect.bottom);
  expect(
    Math.abs(d1Metrics.elRect.left - dimMetrics.elRect.left)
  ).toBeLessThanOrEqual(1);
  expect(
    Math.abs(d2Metrics.elRect.top - d1Metrics.elRect.top)
  ).toBeLessThanOrEqual(1);

  expect(outerMetrics.outerDotRect).not.toBeNull();
  expect(outerMetrics.outerDotRect?.right).toBeLessThanOrEqual(
    outerMetrics.outerMetaRect.left
  );

  expect(d2Metrics.dotRect).not.toBeNull();
  expect(d2Metrics.dotRect?.left).toBeGreaterThanOrEqual(
    d2Metrics.metaRect.left
  );
  expect(d2Metrics.dotRect?.right).toBeLessThanOrEqual(
    d2Metrics.metaRect.right
  );

  await assertFocusRingInsideMetaLine(
    page,
    browserName,
    download1x,
    download2x
  );
  await assertAllMetaLineDotsValid(page);

  await page.setViewportSize({ height: 720, width: 1280 });
  expect(await countBrightPreviewPixels()).toBeGreaterThan(2000);
  await assertAllMetaLineDotsValid(page);

  const [dimDesktop, d1Desktop, d2Desktop] = await Promise.all([
    getItemMetrics(dimensions),
    getItemMetrics(download1x),
    getItemMetrics(download2x),
  ]);
  expect(
    Math.abs(d1Desktop.textRect.top - dimDesktop.textRect.top)
  ).toBeLessThanOrEqual(0.5);
  expect(
    Math.abs(d2Desktop.textRect.top - dimDesktop.textRect.top)
  ).toBeLessThanOrEqual(0.5);

  await page.setViewportSize({ height: 844, width: 320 });
  await page.goto("/open-graph-image");
  await page.evaluate(() => document.fonts.ready);
  await assertAllMetaLineDotsValid(page);

  await page.setViewportSize({ height: 720, width: 1280 });
  await assertAllMetaLineDotsValid(page);
});

test("keeps middot clipping and focus rings valid at the sm breakpoint and scaled root font sizes", async ({
  browserName,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 640 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await assertAllMetaLineDotsValid(page);

  await page.setViewportSize({ height: 844, width: 320 });
  const voomyWebsite = page.getByRole("link", { name: "voomy website" });
  const voomyPreview = page.getByRole("button", { name: "voomy preview" });

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "10px";
  });
  await assertAllMetaLineDotsValid(page);
  await assertFocusRingInsideMetaLine(
    page,
    browserName,
    voomyWebsite,
    voomyPreview
  );

  const [soundControl, themeControl, githubControl] = await Promise.all(
    [
      'button[aria-label="interface sounds"]',
      'button[aria-label="toggle theme"]',
      'a[aria-label="website source code on GitHub"]',
    ].map((selector) =>
      page.locator(selector).evaluate((control) => {
        const rect = control.getBoundingClientRect();
        return {
          centerX: rect.left + rect.width / 2,
          height: rect.height,
          width: rect.width,
        };
      })
    )
  );
  if (!soundControl || !themeControl || !githubControl) {
    throw new Error("Missing top-right icon controls");
  }
  for (const control of [soundControl, themeControl, githubControl]) {
    expect(control.width).toBeGreaterThanOrEqual(24);
    expect(control.height).toBeGreaterThanOrEqual(24);
  }
  expect(themeControl.centerX - soundControl.centerX).toBeGreaterThanOrEqual(
    24
  );
  expect(githubControl.centerX - themeControl.centerX).toBeGreaterThanOrEqual(
    24
  );

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  await assertAllMetaLineDotsValid(page);
  await assertFocusRingInsideMetaLine(
    page,
    browserName,
    voomyWebsite,
    voomyPreview
  );

  const headerResumeRect = await page
    .getByRole("link", { exact: true, name: "résumé" })
    .evaluate((el) => el.getBoundingClientRect().toJSON() as Rect);
  const headerGithubRect = await page
    .getByRole("link", { name: "website source code on GitHub" })
    .evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        height: rect.height,
        top: rect.top,
        width: rect.width,
      };
    });
  expect(headerResumeRect.left).toBeGreaterThanOrEqual(0);
  expect(headerResumeRect.right).toBeLessThanOrEqual(320);
  expect(Math.abs(headerResumeRect.top - headerGithubRect.top)).toBeLessThan(2);
  expect(headerGithubRect.width).toBe(32);
  expect(headerGithubRect.height).toBe(32);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);

  await page.setViewportSize({ height: 844, width: 528 });
  const specializationLines = await page
    .locator("header p span")
    .last()
    .evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    });
  expect(specializationLines).toBe(1);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = "";
  });
  await page.setViewportSize({ height: 260, width: 1280 });
  const sidebarAbout = page
    .getByRole("navigation", { name: "page sections" })
    .getByRole("link", { exact: true, name: "about" });
  await sidebarAbout.click();
  await expect(sidebarAbout).toHaveAttribute("aria-current", "location");

  await page.setViewportSize({ height: 844, width: 320 });
  await page.goto("/registry");
  await page.evaluate(() => document.fonts.ready);
  for (const fontSize of ["16px", "18px", "32px"]) {
    // Wait for layout at each sequential root font size before measuring footer links.
    // oxlint-disable-next-line eslint/no-await-in-loop
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, fontSize);
    // oxlint-disable-next-line eslint/no-await-in-loop
    const spacing = await page.locator("footer a").evaluateAll((links) => {
      const first = links[0]?.getBoundingClientRect();
      const last = links.at(-1)?.getBoundingClientRect();
      if (!first || !last) {
        throw new Error("Missing footer links");
      }
      return {
        dx: Math.abs(
          last.left + last.width / 2 - (first.left + first.width / 2)
        ),
        dy: Math.abs(
          last.top + last.height / 2 - (first.top + first.height / 2)
        ),
      };
    });
    expect(Math.hypot(spacing.dx, spacing.dy)).toBeGreaterThanOrEqual(24);
  }
});
