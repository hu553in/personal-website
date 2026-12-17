import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "playwright/test";

const registryManifest = JSON.parse(
  readFileSync(path.join(process.cwd(), "registry.json"), "utf-8")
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
          content: readFileSync(
            path.join(process.cwd(), expectedFile.path),
            "utf-8"
          ),
          path: expectedFile.path,
          type: expectedFile.type,
        })
      );
    }
  });
}

test("the registry page renders interactive tabs, ASCII controls, and character-limit tooltips", async ({
  page,
}) => {
  await page.goto("/registry");

  const asciiSection = page.locator("#ascii-media");
  await expect(
    asciiSection.getByRole("tab", { name: "install" })
  ).toHaveAttribute("aria-selected", "true");

  const adaptivePreset = asciiSection.getByRole("button", { name: "adaptive" });
  const darkPreset = asciiSection.getByRole("button", { name: "dark" });
  const asciiToggle = asciiSection.getByRole("button", { name: "ASCII mode" });
  await expect(adaptivePreset).toHaveAttribute("aria-pressed", "true");
  await expect(asciiToggle).toHaveAttribute("aria-pressed", "true");

  await darkPreset.click();
  await expect(darkPreset).toHaveAttribute("aria-pressed", "true");
  await expect(asciiToggle).toHaveAttribute("aria-pressed", "true");

  await darkPreset.focus();
  await page.keyboard.press("ArrowRight");
  await expect(adaptivePreset).toBeFocused();
  await expect(adaptivePreset).toHaveCSS("outline-style", "solid");

  await darkPreset.click();
  await expect(darkPreset).toHaveAttribute("aria-pressed", "false");
  await expect(asciiToggle).toHaveAttribute("aria-pressed", "false");

  await asciiSection.getByRole("tab", { name: "use" }).click();
  await expect(asciiSection.locator("pre:visible")).toContainText(
    'fullBackground="dark"'
  );

  const limitSection = page.locator("#character-limit-indicator");
  const trigger = limitSection.getByRole("button", {
    name: /allowed characters/u,
  });
  await trigger.click();
  await expect(limitSection.getByRole("tooltip")).toContainText(
    "allowed characters"
  );
  await page.keyboard.press("Escape");
  await expect(limitSection.getByRole("tooltip")).toHaveCount(0);
});
