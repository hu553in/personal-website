import { describe, expect, it } from "vitest";

import { desktopMetrics, layoutTagCloud } from "./tag-cloud-layout";

describe("tag cloud layout", () => {
  it("keeps the largest words together at the center only when they fit", () => {
    const groups = [
      {
        items: [
          { name: "Go", weight: 4 },
          { name: "Python", weight: 2 },
          { name: "Java/Kotlin", weight: 4 },
          { name: "Rust", weight: 1 },
          { name: "TypeScript", weight: 4 },
          { name: "JavaScript", weight: 3 },
        ],
        label: "languages",
      },
    ] as const;
    const desktop = layoutTagCloud(groups, desktopMetrics);
    const center = desktop.at(Math.floor(desktop.length / 2));
    expect(center?.items.map((item) => item.name).toSorted()).toStrictEqual([
      "Go",
      "Java/Kotlin",
      "TypeScript",
    ]);
    expect(center?.wide).toBeTruthy();

    const narrowTwoRow = layoutTagCloud(groups, {
      ...desktopMetrics,
      width: 708,
    });
    const wideTwoRow = layoutTagCloud(groups, {
      ...desktopMetrics,
      width: 709,
    });
    expect(
      wideTwoRow.map((row) => row.items.map((item) => item.name))
    ).toStrictEqual(
      narrowTwoRow.map((row) => row.items.map((item) => item.name))
    );

    const phone = layoutTagCloud(groups, {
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

  it("defaults omitted weights to 2, keeps duplicate names uniquely keyed, and guards empty or invalid inputs", () => {
    expect(layoutTagCloud([], desktopMetrics)).toStrictEqual([]);
    expect(
      layoutTagCloud([{ items: [], label: "empty" }], desktopMetrics)
    ).toStrictEqual([]);

    const rows = layoutTagCloud(
      [
        { items: [{ name: "Docker" }], label: "infra" },
        { items: [{ name: "Docker", weight: 3 }], label: "tools" },
      ],
      {
        ...desktopMetrics,
        gap: -5,
        width: Number.NaN,
      }
    );
    const items = rows.flatMap((row) => row.items);
    expect(items).toHaveLength(2);
    expect(new Set(items.map((item) => item.key)).size).toBe(2);
    expect(items.find((item) => item.category === "infra")?.weight).toBe(2);
    expect(items.find((item) => item.category === "tools")?.weight).toBe(3);

    const tiny = layoutTagCloud(
      [
        { items: [{ name: "Go", weight: 4 }], label: "languages" },
        { items: [{ name: "Docker" }], label: "infra" },
      ],
      {
        ...desktopMetrics,
        gap: 0,
        width: 2,
      }
    );
    expect(tiny).toHaveLength(2);
  });
});
