import { describe, expect, it } from "vitest";

import { desktopMetrics, layoutSkillsCloud } from "./skills-layout";

describe("skills layout", () => {
  it("keeps the largest words together at the center only when they fit", () => {
    const groups = [
      {
        label: "languages",
        items: [
          { name: "Go", weight: 4 },
          { name: "Python", weight: 2 },
          { name: "Java/Kotlin", weight: 4 },
          { name: "Rust", weight: 1 },
          { name: "TypeScript", weight: 4 },
          { name: "JavaScript", weight: 3 },
        ],
      },
    ] as const;
    const desktop = layoutSkillsCloud(groups, desktopMetrics);
    const center = desktop.at(Math.floor(desktop.length / 2));
    expect(center?.items.map((item) => item.name).toSorted()).toStrictEqual([
      "Go",
      "Java/Kotlin",
      "TypeScript",
    ]);
    expect(center?.wide).toBeTruthy();

    const phone = layoutSkillsCloud(groups, {
      compact: true,
      gap: 10,
      sizes: { 1: 12, 2: 14, 3: 15, 4: 21 },
      width: 272,
    });
    expect(
      phone.filter((row) => row.items.some((item) => item.weight === 4)).length
    ).toBeGreaterThan(1);
    expect(
      phone.flatMap((row) => row.items.map((item) => item.name)).toSorted()
    ).toStrictEqual(groups[0].items.map((item) => item.name).toSorted());
  });
});
