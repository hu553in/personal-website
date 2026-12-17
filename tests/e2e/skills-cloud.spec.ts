import type { Locator, Page } from "playwright/test";
import { expect, test } from "playwright/test";

const relativeLuminance = ([r, g, b]: readonly [number, number, number]) => {
  const [nr, ng, nb] = [r, g, b].map((value) => {
    const normalized = value / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
};

const contrastRatio = (
  foreground: readonly [number, number, number],
  background: readonly [number, number, number]
) => {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const textColor = (word: Locator) =>
  word.evaluate((el) => getComputedStyle(el).color);

const wordWidth = (word: Locator) =>
  word.evaluate((el) => el.getBoundingClientRect().width);

const skillDimensions = (target: Page) =>
  target.locator("#skills").evaluate((section) => {
    const words = section.querySelector('[data-slot="tag-cloud-words"]');
    const filters = section.querySelector('[data-slot="tag-cloud-filters"]');
    if (!words || !filters) {
      throw new Error("Missing skills or filters");
    }
    const { marginTop, maxWidth } = getComputedStyle(filters);
    return {
      rowGap: getComputedStyle(words).rowGap,
      columnGaps: [
        ...new Set(
          [...words.children].map((row) => getComputedStyle(row).columnGap)
        ),
      ],
      marginTop,
      maxWidth,
      buttons: Object.fromEntries(
        [...section.querySelectorAll("button")].map((button) => {
          const { fontSize, width, height } = getComputedStyle(button);
          return [button.textContent, { fontSize, width, height }];
        })
      ),
    };
  });

const settledRect = (target: Locator) =>
  target.evaluate(async (el) => {
    await Promise.all(
      el.getAnimations().map((animation) => animation.finished)
    );
    const { left, right, top, height, width } = el.getBoundingClientRect();
    return {
      left,
      right,
      top,
      width,
      x: left + width / 2,
      y: top + height / 2,
    };
  });

test.beforeEach(async ({ page }) => {
  await page.goto("/#skills");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('a[href="#skills"]')).toHaveAttribute(
    "aria-current",
    "location"
  );
});

test("hovering a category temporarily replaces a pinned comparison", async ({
  page,
}) => {
  const section = page.locator("#skills");
  const word = section.getByText("Go", { exact: true });
  const plain = await textColor(word);
  const messaging = section.getByText("messaging", { exact: true });
  const backend = section.getByText("backend", { exact: true });
  await section.getByText("React", { exact: true }).hover();
  const muted = await textColor(word);
  expect(muted).not.toBe(plain);
  await messaging.click();
  await expect(messaging).toHaveAttribute("aria-pressed", "true");
  const faded = await textColor(word);
  expect(faded).not.toBe(muted);
  expect(faded).not.toBe(plain);
  await backend.hover();
  await expect(word).toHaveCSS("color", plain);
  await page.mouse.move(2, 2);
  await expect(word).toHaveCSS("color", faded);
  await messaging.focus();
  await backend.hover();
  await page.mouse.down();
  expect(await textColor(word)).toBe(plain);
  await page.mouse.up();
  await expect(backend).toHaveAttribute("aria-pressed", "true");
});

test("faded skill buttons maintain WCAG AA contrast in light and dark themes and stable filter heights", async ({
  page,
}) => {
  const section = page.locator("#skills");
  const messaging = section.getByRole("button", {
    exact: true,
    name: "messaging",
  });
  await messaging.click();
  await expect(messaging).toHaveAttribute("aria-pressed", "true");

  const measureFadedContrast = async (scheme: "dark" | "light") => {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = await section.evaluate((root) => {
      const fadedWord = root.querySelector<HTMLElement>(
        'button[data-emphasis="faded"] > span'
      );
      if (!fadedWord) {
        throw new Error("Missing faded skill word");
      }
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        throw new Error("Missing 2D canvas context");
      }
      const rawBackground = getComputedStyle(
        document.documentElement
      ).backgroundColor;
      const rawForeground = getComputedStyle(fadedWord).color;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = rawBackground;
      context.fillRect(0, 0, 1, 1);
      const [br = 0, bg = 0, bb = 0] = context.getImageData(0, 0, 1, 1).data;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = rawBackground;
      context.fillRect(0, 0, 1, 1);
      context.fillStyle = rawForeground;
      context.fillRect(0, 0, 1, 1);
      const [fr = 0, fg = 0, fb = 0] = context.getImageData(0, 0, 1, 1).data;
      return {
        background: [br, bg, bb] as const,
        foreground: [fr, fg, fb] as const,
      };
    });
    return contrastRatio(colors.foreground, colors.background);
  };

  expect(
    await measureFadedContrast("light"),
    "light faded skill contrast"
  ).toBeGreaterThanOrEqual(4.5);
  expect(
    await measureFadedContrast("dark"),
    "dark faded skill contrast"
  ).toBeGreaterThanOrEqual(4.5);

  await page.setViewportSize({ height: 780, width: 320 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
  });
  const filterHeight = await messaging.evaluate(
    (el) => el.getBoundingClientRect().height
  );
  expect(filterHeight).toBeLessThanOrEqual(40);
});

test("Escape dismisses an open preview before clearing a pinned skill category", async ({
  page,
}) => {
  const section = page.locator("#skills");
  const backend = section.getByText("backend", { exact: true });
  await section.getByText("Go", { exact: true }).click();
  await page
    .getByRole("button", { name: "15 seconds to 500 ms" })
    .press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(backend).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(section.getByText("all", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("Tab reaches filters directly and arrow keys preview before selection", async ({
  page,
  browserName,
}) => {
  const group = page.getByRole("group", { name: "filter skills by category" });
  const backend = group.getByRole("button", { name: "backend" });
  const go = page.locator("#skills").getByText("Go", { exact: true });
  const plain = await textColor(go);
  const previous = page.getByRole("button", { name: "15 seconds to 500 ms" });
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await previous.focus();
  await page.keyboard.press(tab);
  await expect(
    page.locator("#skills").getByRole("link", { name: "Tag cloud" })
  ).toBeFocused();
  await page.keyboard.press(tab);
  await expect(group.getByRole("button", { name: "all" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(backend).toBeFocused();
  await page.keyboard.press("Enter");
  await group.getByRole("button", { name: "messaging" }).hover();
  await page.keyboard.press("ArrowRight");
  await expect(group.getByRole("button", { name: "frontend" })).toBeFocused();
  await page.mouse.move(2, 2);
  await expect(backend).toHaveAttribute("aria-pressed", "true");
  await expect(go).not.toHaveCSS("color", plain);
  await backend.hover();
  await expect(go).toHaveCSS("color", plain);
  await page.mouse.move(2, 2);
  await expect(go).not.toHaveCSS("color", plain);
  await page.keyboard.press("Escape");
  await expect(group.getByRole("button", { name: "all" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(go).toHaveCSS("color", plain);
});

test("the lens eases a word back to its center as the pointer crosses its edge", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const button = page.getByRole("button", { name: "TypeScript, frontend" });
  const word = button.getByText("TypeScript");
  const { left, x: center, y } = await settledRect(button);
  const offsetAt = async (x: number) => {
    await page.mouse.move(x, y);
    const position = await settledRect(word);
    return position.x - center;
  };

  expect(await offsetAt(left - 14)).toBeGreaterThan(1);
  expect(Math.abs(await offsetAt(left - 1))).toBeLessThan(1);
  expect(await offsetAt(left + 1)).toBeCloseTo(0, 1);
});

test("the lens magnifies the word without moving its hit target and stops with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const go = page.getByRole("button", { exact: true, name: "Go, backend" });
  const word = go.getByText("Go");
  const original = await wordWidth(word);
  const playwright = page
    .locator("#skills")
    .getByText("Playwright", { exact: true });
  const idle = await textColor(playwright);
  await go.hover();
  await expect(playwright).not.toHaveCSS("color", idle);
  await expect.poll(() => wordWidth(word)).toBeGreaterThan(original);
  const hitTarget = await go.boundingBox();
  expect(hitTarget?.width).toBe(original);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => wordWidth(word)).toBe(original);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => wordWidth(word)).toBeGreaterThan(original);
});

test("with reduced motion the highlight follows the word under a stationary pointer", async ({
  page,
}) => {
  const words = page.locator("#skills");
  const java = words.getByText("Java/Kotlin", { exact: true });
  const typescript = words.getByText("TypeScript", { exact: true });
  const plain = await textColor(java);

  await typescript.hover();
  await expect(java).not.toHaveCSS("color", plain);
  await page.setViewportSize({ height: 720, width: 1720 });
  await expect(java).toHaveCSS("color", plain);
  await expect(typescript).not.toHaveCSS("color", plain);
});

test("clicking a magnified word overhang selects its category", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const button = page.getByRole("button", { name: "TypeScript, frontend" });
  const word = button.getByText("TypeScript");
  const initial = await settledRect(button);
  const x = initial.left - 2;

  await page.mouse.move(initial.x, initial.y);
  const magnified = await settledRect(word);
  expect(magnified.left).toBeLessThan(x);
  await page.mouse.move(x, initial.y);
  const hovered = await settledRect(word);
  expect(hovered.left).toBeLessThan(x);
  expect(await settledRect(button)).toEqual(initial);

  await page.mouse.click(x, initial.y);
  await expect(
    page.getByRole("button", { name: "frontend", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
});

test("resizing and scrolling under a stationary pointer keep the lens aligned", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const words = page.locator("#skills");
  const java = words.getByText("Java/Kotlin", { exact: true });
  const containers = words.getByText("Testcontainers", { exact: true });
  await java.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const first = await settledRect(java);
  const second = await settledRect(containers);
  const x =
    (Math.max(first.left, second.left) + Math.min(first.right, second.right)) /
    2;
  const delta = Math.round(second.y - first.y);
  const section = await settledRect(words);
  const toSectionStart = Math.ceil(first.y - section.top);

  await page.mouse.move(x, first.y);
  const { width: magnified } = await settledRect(java);
  expect(magnified).toBeGreaterThan(first.width);
  await page.setViewportSize({ height: 800, width: 1280 });
  const resized = await settledRect(java);
  expect(resized.width).toBeCloseTo(magnified, 1);

  await page.mouse.wheel(0, delta);
  await expect
    .poll(() => wordWidth(containers))
    .toBeGreaterThan(second.width + 8);
  await expect.poll(() => wordWidth(java)).toBeLessThan(magnified);

  await page.mouse.wheel(0, -delta - toSectionStart);
  await expect.poll(() => wordWidth(containers)).toBeCloseTo(second.width, 1);
  await page.mouse.wheel(0, toSectionStart);
  await expect.poll(() => wordWidth(java)).toBeCloseTo(magnified, 1);
});

test("skills keep their sizes and rows at widths that round to the same pixel", async ({
  page,
}) => {
  const pairs = await page.locator("#skills").evaluate((section) => {
    const resize = (width: string) => {
      section.style.width = width;
      window.dispatchEvent(new Event("resize"));
    };
    const layoutAt = (width: number) => {
      resize("");
      resize(`${width}px`);
      return {
        gaps: [
          ...section.querySelectorAll('[data-slot="tag-cloud-words"] > *'),
        ].map((row) => getComputedStyle(row).columnGap),
        buttons: [...section.querySelectorAll("button")].map((button) => [
          button.textContent,
          button.offsetTop,
          button.offsetWidth,
          getComputedStyle(button).fontSize,
        ]),
      };
    };
    const boundaries = [245, 289, 530].flatMap((limit) => [
      limit - 0.25,
      limit + 0.25,
      limit + 0.5,
    ]);
    return [...boundaries, 299.5, 538.5].map((width) => ({
      width,
      fractional: layoutAt(width),
      rounded: layoutAt(Math.round(width)),
    }));
  });

  for (const { width, fractional, rounded } of pairs) {
    expect(fractional, `${width}px`).toEqual(rounded);
  }
});

test.describe("touch", () => {
  test.use({ hasTouch: true, viewport: { height: 780, width: 390 } });
  test("a touch in a gap preserves the mouse preview until the mouse moves away", async ({
    page,
  }) => {
    const section = page.locator("#skills");
    const word = section.getByText("Go", { exact: true });
    const messaging = section.getByText("messaging", { exact: true });
    const plain = await textColor(word);
    await messaging.tap();
    await expect(word).not.toHaveCSS("color", plain);
    await section.getByText("backend", { exact: true }).hover();
    await expect(word).toHaveCSS("color", plain);
    const left = await section.evaluate(
      (el) => el.getBoundingClientRect().left
    );
    const top = await section
      .getByRole("button")
      .first()
      .evaluate((el) => el.getBoundingClientRect().top);
    await page.touchscreen.tap(left + 4, top - 3);
    await expect(messaging).toHaveAttribute("aria-pressed", "true");
    expect(await textColor(word)).toBe(plain);
    await word.hover();
    await expect(word).not.toHaveCSS("color", plain);
  });

  test("taps select the category and it survives reflow on a narrow phone", async ({
    page,
  }) => {
    const cloud = page.locator("#skills");
    const kafka = cloud.getByText("Kafka", { exact: true });
    const filter = cloud.getByRole("button", {
      name: "messaging",
      exact: true,
    });
    await kafka.tap();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    const large = cloud.getByText("TypeScript", { exact: true });
    const original = await wordWidth(large);
    await page.setViewportSize({ width: 320, height: 780 });
    await expect.poll(() => wordWidth(large)).toBeLessThan(original);
    await expect
      .poll(() =>
        cloud.evaluate((section) => {
          const bounds = section.getBoundingClientRect();
          return [...section.querySelectorAll("button")].every((button) => {
            const rect = button.getBoundingClientRect();
            return (
              rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
            );
          });
        })
      )
      .toBe(true);
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await kafka.tap();
    await expect(filter).toHaveAttribute("aria-pressed", "false");
  });
});

for (const width of [320, 390]) {
  test.describe(`touch at ${width}px`, () => {
    test.use({ hasTouch: true, viewport: { height: 780, width } });

    test("skill words and filters have their mobile sizes and spacing before hydration", async ({
      browser,
      page,
    }) => {
      const server = await browser.newPage({
        javaScriptEnabled: false,
        viewport: page.viewportSize(),
      });
      try {
        await server.goto(page.url());
        const hydrated = await skillDimensions(page);
        expect(hydrated.rowGap).toBe("5px");
        if (width === 320) {
          expect(hydrated.columnGaps).toEqual(["10px"]);
        }
        await expect.poll(() => skillDimensions(server)).toEqual(hydrated);
      } finally {
        await server.close();
      }
    });
  });
}
