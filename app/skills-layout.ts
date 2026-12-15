import type { SkillGroup, SkillWeight } from "./profile-data";

type SkillMetrics = Readonly<{
  compact: boolean;
  gap: number;
  sizes: Readonly<Record<SkillWeight, number>>;
  width: number;
}>;

const desktopMetrics: SkillMetrics = {
  compact: false,
  gap: 21,
  sizes: { 1: 13, 2: 16, 3: 18, 4: 35 },
  width: 592,
};
const wideCoreGap = 28;

const tracking: Readonly<Record<SkillWeight, number>> = {
  1: 0,
  2: -0.02,
  3: -0.02,
  4: -0.045,
};

const layoutSkillsCloud = (
  groups: readonly SkillGroup[],
  { compact, gap, sizes, width }: SkillMetrics
) => {
  const queue = groups
    .flatMap(({ items, label }) =>
      items.map(({ name, weight }) => {
        const fontSize = sizes[weight];
        const spacing = tracking[weight];
        return {
          name,
          weight,
          category: label,
          style: { letterSpacing: `${spacing}em` },
          span: name.length * fontSize * (0.6 + spacing) + gap,
        };
      })
    )
    .toSorted((a, b) => b.weight - a.weight || b.span - a.span);

  const extent = (items: typeof queue) =>
    items.reduce((total, item) => total + item.span, 0);
  const limit = width + gap - 2;
  const count = Math.max(1, Math.round(extent(queue) / limit / 0.7));
  const rows = Array.from({ length: count }, (_, index) => ({
    items: [] as typeof queue,
    used: 0,
    y: (2 * index + 1 - count) / (count + 0.5),
  }));
  const strongest = queue.filter((skill) => skill.weight === 4);
  const core =
    strongest.length > 1 && extent(strongest) <= limit
      ? rows[Math.floor(count / 2)]
      : undefined;
  if (core) {
    core.items = queue.splice(0, strongest.length);
    core.used = extent(strongest);
  }

  for (const skill of queue) {
    let target: (typeof rows)[number] | undefined;
    let nearest = Infinity;
    for (const row of rows) {
      const next = row.used + skill.span;
      if (row === core || next > limit) {
        continue;
      }
      const radius = Math.hypot(row.y, next / limit);
      if (radius < nearest) {
        target = row;
        nearest = radius;
      }
    }
    if (!target) {
      target = { items: [], used: 0, y: 1 };
      rows.push(target);
    }
    target.items.push(skill);
    target.used += skill.span;
  }

  return rows
    .filter((row) => row.items.length)
    .map((row) => {
      const items = row.items.slice(0, 1);
      let balance = 0;
      for (const skill of row.items.slice(1)) {
        if (balance > 0) {
          items.unshift(skill);
          balance -= skill.span;
        } else {
          items.push(skill);
          balance += skill.span;
        }
      }
      const wide =
        row === core &&
        !compact &&
        row.used + (items.length - 1) * (wideCoreGap - gap) < limit;
      return { items, wide };
    });
};

export { desktopMetrics, layoutSkillsCloud, wideCoreGap };
export type { SkillMetrics };
