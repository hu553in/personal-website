type TagWeight = 1 | 2 | 3 | 4;

type TagCloudItem = Readonly<{
  name: string;
  weight?: TagWeight;
}>;

type TagCloudGroup = Readonly<{
  items: readonly TagCloudItem[];
  label: string;
}>;

type TagCloudMetrics = Readonly<{
  compact: boolean;
  gap: number;
  sizes: Readonly<Record<TagWeight, number>>;
  width: number;
}>;

type LaidOutTag = Readonly<{
  category: string;
  key: string;
  name: string;
  span: number;
  style: Readonly<{ letterSpacing: string }>;
  weight: TagWeight;
}>;

type TagCloudRow = Readonly<{
  items: readonly LaidOutTag[];
  wide: boolean;
}>;

const defaultTagWeight: TagWeight = 2;

const desktopMetrics: TagCloudMetrics = {
  compact: false,
  gap: 21,
  sizes: { 1: 13, 2: 16, 3: 18, 4: 35 },
  width: 592,
};

const wideCoreGap = 28;

const tracking: Readonly<Record<TagWeight, number>> = {
  1: 0,
  2: -0.02,
  3: -0.02,
  4: -0.045,
};

const layoutTagCloud = (
  groups: readonly TagCloudGroup[],
  { compact, gap, sizes, width }: TagCloudMetrics
): readonly TagCloudRow[] => {
  const safeWidth =
    Number.isFinite(width) && width > 0 ? width : desktopMetrics.width;
  const safeGap = Number.isFinite(gap) && gap >= 0 ? gap : desktopMetrics.gap;

  const queue: LaidOutTag[] = groups.flatMap(({ items, label }, groupIndex) =>
    items.map(({ name, weight = defaultTagWeight }, itemIndex) => {
      const fontSize = sizes[weight];
      const spacing = tracking[weight];
      return {
        category: label,
        key: `${groupIndex}:${itemIndex}:${name}`,
        name,
        span: name.length * fontSize * (0.6 + spacing) + safeGap,
        style: { letterSpacing: `${spacing}em` },
        weight,
      };
    })
  );
  // oxlint-disable-next-line unicorn/no-array-sort -- Standalone registry consumers may target ES2022 without Array.prototype.toSorted.
  queue.sort((a, b) => b.weight - a.weight || b.span - a.span);

  if (queue.length === 0) {
    return [];
  }

  const extent = (items: readonly LaidOutTag[]) =>
    items.reduce((total, item) => total + item.span, 0);
  const limit = Math.max(1, safeWidth + safeGap - 2);
  const strongest = queue.filter((tag) => tag.weight === 4);
  const reserveCore = strongest.length > 1 && extent(strongest) <= limit;
  const minRows = reserveCore && strongest.length < queue.length ? 2 : 1;
  const count = Math.min(
    queue.length,
    Math.max(minRows, Math.round(extent(queue) / limit / 0.7))
  );
  const rows = Array.from({ length: count }, (_, index) => ({
    items: [] as LaidOutTag[],
    used: 0,
    y: (2 * index + 1 - count) / (count + 0.5),
  }));
  const core = reserveCore ? rows[Math.floor(count / 2)] : undefined;
  if (core) {
    core.items = queue.splice(0, strongest.length);
    core.used = extent(strongest);
  }

  for (const tag of queue) {
    let target: (typeof rows)[number] | undefined;
    let nearest = Infinity;
    for (const row of rows) {
      const next = row.used + tag.span;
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
    target.items.push(tag);
    target.used += tag.span;
  }

  return rows
    .filter((row) => row.items.length > 0)
    .map((row) => {
      const items = row.items.slice(0, 1);
      let balance = 0;
      for (const tag of row.items.slice(1)) {
        if (balance > 0) {
          items.unshift(tag);
          balance -= tag.span;
        } else {
          items.push(tag);
          balance += tag.span;
        }
      }
      const wide =
        row === core &&
        !compact &&
        row.used + (items.length - 1) * (wideCoreGap - safeGap) < limit;
      return { items, wide };
    });
};

export { desktopMetrics, layoutTagCloud, wideCoreGap };
export type { TagCloudGroup, TagCloudItem, TagCloudMetrics, TagWeight };
