import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { cometProgressDocumentation } from "./comet-progress-documentation";

const registryManifest = JSON.parse(
  readFileSync(path.join(process.cwd(), "registry.json"), "utf-8")
) as {
  items: {
    description?: string;
    name: string;
    registryDependencies?: string[];
    title?: string;
  }[];
};

describe("registry content", () => {
  it("keeps the registry manifest aligned with the component documentation", () => {
    const manifestItem = registryManifest.items.find(
      (item) => item.name === cometProgressDocumentation.id
    );

    expect(manifestItem).toStrictEqual(
      expect.objectContaining({
        description: cometProgressDocumentation.description,
        registryDependencies: ["utils"],
        title: cometProgressDocumentation.title,
      })
    );
  });
});
