import { describe, expect, it } from "vitest";

import { layoutSkillsCloud } from "./skills-layout";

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
    const { lines } = layoutSkillsCloud(groups, 592);
    const center = lines.at(Math.floor(lines.length / 2));
    expect(center?.items.map((item) => item.name).toSorted()).toStrictEqual([
      "Go",
      "Java/Kotlin",
      "TypeScript",
    ]);

    const phone = layoutSkillsCloud(groups, 272).lines;
    expect(
      phone.filter((row) => row.items.some((item) => item.weight === 4)).length
    ).toBeGreaterThan(1);
    expect(
      phone.flatMap((row) => row.items.map((item) => item.name)).toSorted()
    ).toStrictEqual(groups[0].items.map((item) => item.name).toSorted());
  });
});
