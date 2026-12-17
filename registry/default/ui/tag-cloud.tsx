"use client";

import type { ComponentProps, CSSProperties } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import type {
  TagCloudGroup,
  TagCloudMetrics,
  TagWeight,
} from "@/lib/tag-cloud-layout";
import {
  desktopMetrics,
  layoutTagCloud,
  wideCoreGap,
} from "@/lib/tag-cloud-layout";
import { cn } from "@/lib/utils";

const allCategory = Symbol("all");

type Selection = string | typeof allCategory;
type Emphasis = "faded" | "highlight" | "muted";

type Hover = Readonly<{
  category: Selection;
  source: "filter" | "word";
}>;

type Point = Readonly<{
  x: number;
  y: number;
}>;

type FilterOption = Readonly<{
  key: string;
  label: string;
  value: Selection;
}>;

type DataAttributes = Readonly<Record<`data-${string}`, string | undefined>>;

type TagCloudChangeReason = "click" | "escape";

type TagCloudButtonProps = Omit<
  ComponentProps<"button">,
  | "aria-label"
  | "aria-pressed"
  | "children"
  | "onBlur"
  | "onClick"
  | "onFocus"
  | "onPointerEnter"
  | "onPointerLeave"
  | "ref"
  | "style"
  | "tabIndex"
  | "type"
> &
  DataAttributes;

type TagCloudProps = Omit<
  ComponentProps<"div">,
  "children" | "defaultValue" | "onChange" | "ref"
> & {
  allLabel?: string;
  defaultValue?: string | null;
  filterLabel?: string;
  filterProps?: TagCloudButtonProps;
  groups: readonly TagCloudGroup[];
  onValueChange?: (
    category: string | null,
    reason?: TagCloudChangeReason
  ) => void;
  tagProps?: TagCloudButtonProps;
  value?: string | null;
};

// Registry consumers may server-render on React 18, where useLayoutEffect warns.
const useClientLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const desktopStyle = {
  "--tag-core-gap": `${wideCoreGap}px`,
  "--tag-gap": `${desktopMetrics.gap}px`,
  "--tag-size-1": `${desktopMetrics.sizes[1]}px`,
  "--tag-size-2": `${desktopMetrics.sizes[2]}px`,
  "--tag-size-3": `${desktopMetrics.sizes[3]}px`,
  "--tag-size-4": `${desktopMetrics.sizes[4]}px`,
} as CSSProperties;

const pixels = (value: string) => Number(value.trim().replace("px", ""));

const finitePositive = (value: number, fallback: number) =>
  Number.isFinite(value) && value > 0 ? value : fallback;

const readMetrics = (cloud: HTMLElement, width: number): TagCloudMetrics => {
  const style = getComputedStyle(cloud);
  const size = (weight: TagWeight) =>
    pixels(style.getPropertyValue(`--tag-size-${weight}`));
  const size4 = size(4);

  return {
    compact: style.getPropertyValue("--tag-compact").trim() === "1",
    gap: finitePositive(
      pixels(style.columnGap) || pixels(style.getPropertyValue("--tag-gap")),
      desktopMetrics.gap
    ),
    sizes: {
      1: finitePositive(size(1), desktopMetrics.sizes[1]),
      2: finitePositive(size(2), desktopMetrics.sizes[2]),
      3: finitePositive(size(3), desktopMetrics.sizes[3]),
      4: finitePositive(
        size4 || pixels(style.fontSize),
        desktopMetrics.sizes[4]
      ),
    },
    width,
  };
};

const toSelection = (value: string | null | undefined): Selection =>
  value === null || value === undefined ? allCategory : value;

const fromSelection = (selection: Selection): string | null =>
  selection === allCategory ? null : selection;

const isValidSelection = (
  selection: Selection,
  categories: readonly string[]
) => selection === allCategory || categories.includes(selection);

const getTabStopIndex = (
  filters: readonly FilterOption[],
  focused: Selection | null,
  pinned: Selection
) => {
  const focusedIndex =
    focused === null
      ? -1
      : filters.findIndex((filter) => filter.value === focused);
  if (focusedIndex !== -1) {
    return focusedIndex;
  }
  const pinnedIndex = filters.findIndex((filter) => filter.value === pinned);
  return pinnedIndex === -1 ? 0 : pinnedIndex;
};

const getNextFilterIndex = (
  key: string,
  index: number,
  length: number,
  rtl = false
) => {
  const nextKey = rtl ? "ArrowLeft" : "ArrowRight";
  const previousKey = rtl ? "ArrowRight" : "ArrowLeft";
  if (key === nextKey || key === "ArrowDown") {
    return (index + 1) % length;
  }
  if (key === previousKey || key === "ArrowUp") {
    return (index - 1 + length) % length;
  }
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return length - 1;
  }
  return null;
};

const getTagEmphasis = (
  category: string,
  active: Selection,
  hoverSource: Hover["source"] | undefined
): Emphasis | undefined => {
  if (active === allCategory) {
    return;
  }
  if (category === active) {
    return "highlight";
  }
  return hoverSource === "word" ? "muted" : "faded";
};

const overlaySelector = 'dialog[open], [role="dialog"], [role="tooltip"]';

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT");

const isOverlayVisible = (overlay: Element) => {
  if (overlay.closest('[hidden], [aria-hidden="true"], [inert]')) {
    return false;
  }
  if (typeof overlay.checkVisibility === "function") {
    return overlay.checkVisibility({ visibilityProperty: true });
  }
  return (
    overlay.getClientRects().length > 0 &&
    getComputedStyle(overlay).visibility !== "hidden"
  );
};

const hasExternalOpenOverlay = (root: HTMLElement | null) =>
  [...document.querySelectorAll(overlaySelector)].some(
    (overlay) => (!root || !overlay.contains(root)) && isOverlayVisible(overlay)
  );

const shouldHandleEscape = (event: KeyboardEvent, root: HTMLElement | null) => {
  if (
    event.key !== "Escape" ||
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.repeat ||
    event.isComposing ||
    isEditableTarget(event.target)
  ) {
    return false;
  }
  const targetCloud =
    event.target instanceof Element
      ? event.target.closest('[data-slot="tag-cloud"]')
      : null;
  if (targetCloud && targetCloud !== root) {
    return false;
  }
  return !hasExternalOpenOverlay(root);
};

const wordSelector = '[data-slot="tag-cloud-word"]';

const resetLens = (cloud: HTMLDivElement) => {
  for (const word of cloud.querySelectorAll<HTMLElement>(wordSelector)) {
    word.style.removeProperty("--lens");
  }
};

const moveLens = (cloud: HTMLDivElement, point: Point, compact: boolean) => {
  const words = [...cloud.querySelectorAll<HTMLElement>(wordSelector)].map(
    (word) => ({
      rect: word.getBoundingClientRect(),
      word,
    })
  );

  for (const { rect, word } of words) {
    if (rect.width <= 0 || rect.height <= 0) {
      continue;
    }
    const rx =
      (Math.max(rect.left, Math.min(point.x, rect.right)) - point.x) / 65;
    const ry =
      (Math.max(rect.top, Math.min(point.y, rect.bottom)) - point.y) / 37;
    const influence = Math.exp(-(rx ** 2 + ry ** 2));
    const dx = rx * influence * (compact ? 4 : 8);
    const dy = ry * influence * (compact ? 2.5 : 5);
    const scale =
      1 + Math.min(0.14, (compact ? 6 : 12) / rect.width) * influence;
    word.style.setProperty(
      "--lens",
      `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${scale.toFixed(3)})`
    );
  }
};

const TagCloudFilters = ({
  active,
  filterLabel,
  filterProps,
  filters,
  focused,
  onBlurGroup,
  onFocusFilter,
  onHoverFilter,
  onSelect,
  pinned,
}: Readonly<{
  active: Selection;
  filterLabel: string;
  filterProps: TagCloudButtonProps | undefined;
  filters: readonly FilterOption[];
  focused: Selection | null;
  onBlurGroup: () => void;
  onFocusFilter: (category: Selection) => void;
  onHoverFilter: (category: Selection | null) => void;
  onSelect: (category: Selection) => void;
  pinned: Selection;
}>) => {
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [activeTabStop, setActiveTabStop] = useState<Selection | null>(null);
  const safeActiveTabStop =
    activeTabStop !== null &&
    filters.some((filter) => filter.value === activeTabStop)
      ? activeTabStop
      : null;
  if (activeTabStop !== null && safeActiveTabStop === null) {
    setActiveTabStop(null);
  }
  const tabStopIndex = getTabStopIndex(
    filters,
    focused ?? safeActiveTabStop,
    pinned
  );
  const {
    className: customClassName,
    onKeyDown: customOnKeyDown,
    ...restFilterProps
  } = filterProps ?? {};

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    customOnKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const nextIndex = getNextFilterIndex(event.key, index, filters.length, rtl);
    if (nextIndex === null) {
      return;
    }
    event.preventDefault();
    const nextFilter = filters[nextIndex];
    const nextButton = buttonRefs.current[nextIndex];
    if (!nextFilter || !nextButton) {
      return;
    }
    nextButton.focus();
    onFocusFilter(nextFilter.value);
  };

  return (
    <fieldset
      aria-label={filterLabel}
      className="text-muted-foreground mx-auto mt-[24px] flex max-w-max min-w-0 flex-wrap justify-center border-0 p-0 text-[13px] @max-[530.5px]/cloud:mt-[20px] @max-[530.5px]/cloud:max-w-[278px]"
      data-slot="tag-cloud-filters"
    >
      {filters.map((filter, index) => (
        <button
          key={filter.key}
          ref={(node) => {
            buttonRefs.current[index] = node;
          }}
          {...restFilterProps}
          aria-pressed={pinned === filter.value}
          className={cn(
            "focus-visible:outline-ring data-active:text-foreground min-h-[34px] cursor-pointer touch-manipulation rounded-sm px-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:font-medium aria-pressed:underline aria-pressed:underline-offset-[6px] motion-safe:transition-colors motion-reduce:transition-none @max-[530.5px]/cloud:min-h-[36px] @max-[530.5px]/cloud:px-[7px] @max-[289.5px]/cloud:px-[5px]",
            customClassName
          )}
          data-active={active === filter.value || undefined}
          data-slot="tag-cloud-filter"
          onBlur={() => {
            setActiveTabStop(null);
            onBlurGroup();
          }}
          onClick={() => {
            onSelect(pinned === filter.value ? allCategory : filter.value);
          }}
          onFocus={(event) => {
            setActiveTabStop(filter.value);
            if (event.currentTarget.matches(":focus-visible")) {
              onFocusFilter(filter.value);
            }
          }}
          onKeyDown={(event) => handleKeyDown(event, index)}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") {
              onHoverFilter(filter.value);
            }
          }}
          onPointerLeave={(event) => {
            if (event.pointerType === "mouse") {
              onHoverFilter(null);
            }
          }}
          tabIndex={index === tabStopIndex ? 0 : -1}
          type="button"
        >
          {filter.label}
        </button>
      ))}
    </fieldset>
  );
};

const resolveCloudSelection = ({
  focused,
  groups,
  hover,
  internalPinned,
  value,
}: Readonly<{
  focused: Selection | null;
  groups: readonly TagCloudGroup[];
  hover: Hover | null;
  internalPinned: Selection;
  value: string | null | undefined;
}>): Readonly<{
  active: Selection;
  categoryLabels: readonly string[];
  hasActiveState: boolean;
  isControlled: boolean;
  isInteractive: boolean;
  pinned: Selection;
  safeFocused: Selection | null;
  safeHover: Hover | null;
}> => {
  const categoryLabels = [...new Set(groups.map((group) => group.label))];
  const isInteractive = categoryLabels.length > 1;
  const isControlled = value !== undefined;
  const rawPinned = isControlled ? toSelection(value) : internalPinned;
  const pinned: Selection =
    isInteractive && isValidSelection(rawPinned, categoryLabels)
      ? rawPinned
      : allCategory;
  const safeFocused: Selection | null =
    isInteractive &&
    focused !== null &&
    isValidSelection(focused, categoryLabels)
      ? focused
      : null;
  const safeHover: Hover | null =
    isInteractive &&
    hover !== null &&
    (hover.source === "filter" || pinned === allCategory) &&
    isValidSelection(hover.category, categoryLabels)
      ? hover
      : null;

  const active = safeHover?.category ?? safeFocused ?? pinned;

  return {
    active,
    categoryLabels,
    hasActiveState:
      isInteractive && (pinned !== allCategory || active !== allCategory),
    isControlled,
    isInteractive,
    pinned,
    safeFocused,
    safeHover,
  };
};

const TagCloudWordLabel = ({
  emphasis,
  name,
}: Readonly<{
  emphasis: Emphasis | undefined;
  name: string;
}>) => (
  <span
    className={cn(
      "motion-safe:transition-[transform,color] motion-safe:duration-[245ms,200ms] motion-safe:ease-[cubic-bezier(0.22,0.78,0.28,1),ease] motion-safe:group-[:hover]/cloud:transform-(--lens,none)",
      emphasis === "faded" && "text-muted-foreground",
      emphasis === "highlight" &&
        "text-foreground [text-shadow:0_0_0.45px_currentColor] contrast-more:underline forced-colors:underline",
      emphasis === "muted" &&
        "text-[color-mix(in_srgb,var(--muted-foreground)_75%,var(--tag-text))]"
    )}
  >
    {name}
  </span>
);

const TagCloudWord = ({
  category,
  className,
  emphasis,
  isInteractive,
  itemStyle,
  name,
  onHoverWord,
  onSelect,
  pinned,
  restTagProps,
  weight,
}: Readonly<{
  category: string;
  className: string;
  emphasis: Emphasis | undefined;
  isInteractive: boolean;
  itemStyle: CSSProperties;
  name: string;
  onHoverWord: (category: string) => void;
  onSelect: (category: Selection) => void;
  pinned: Selection;
  restTagProps: Omit<TagCloudButtonProps, "className">;
  weight: TagWeight;
}>) => {
  if (!isInteractive) {
    return (
      <span
        className={className}
        data-slot="tag-cloud-word"
        data-weight={weight}
        style={itemStyle}
      >
        <TagCloudWordLabel emphasis={emphasis} name={name} />
      </span>
    );
  }

  return (
    <button
      {...restTagProps}
      aria-label={`${name}, ${category}`}
      aria-pressed={pinned === category}
      className={className}
      data-category={category}
      data-emphasis={emphasis}
      data-slot="tag-cloud-word"
      data-weight={weight}
      onClick={() => onSelect(pinned === category ? allCategory : category)}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && pinned === allCategory) {
          onHoverWord(category);
        }
      }}
      style={itemStyle}
      tabIndex={-1}
      type="button"
    >
      <TagCloudWordLabel emphasis={emphasis} name={name} />
    </button>
  );
};

const TagCloud = ({
  allLabel = "all",
  className,
  defaultValue = null,
  filterLabel = "filter tags by category",
  filterProps,
  groups,
  onValueChange,
  style,
  tagProps,
  value,
  ...props
}: TagCloudProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const cloudRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<Point | null>(null);
  const [metrics, setMetrics] = useState(desktopMetrics);
  const [internalPinned, setInternalPinned] = useState<Selection>(() =>
    toSelection(defaultValue)
  );
  const [focused, setFocused] = useState<Selection | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const reducedMotion = useReducedMotion();

  const {
    active,
    categoryLabels,
    hasActiveState,
    isControlled,
    isInteractive,
    pinned,
    safeFocused,
    safeHover,
  } = resolveCloudSelection({
    focused,
    groups,
    hover,
    internalPinned,
    value,
  });

  if (focused !== null && safeFocused === null) {
    setFocused(null);
  }
  if (hover !== null && safeHover === null) {
    setHover(null);
  }

  const { compact } = metrics;
  const lines = layoutTagCloud(groups, metrics);
  const filters: readonly FilterOption[] = [
    { key: "all", label: allLabel, value: allCategory },
    ...categoryLabels.map((label) => ({
      key: `category:${label}`,
      label,
      value: label,
    })),
  ];

  const select = (next: Selection) => {
    if (!isControlled) {
      setInternalPinned(next);
    }
    setFocused(null);
    setHover(null);
    if (next !== pinned) {
      onValueChange?.(fromSelection(next), "click");
    }
  };

  useEffect(() => {
    if (!hasActiveState) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldHandleEscape(event, rootRef.current)) {
        return;
      }
      event.preventDefault();
      if (!isControlled) {
        setInternalPinned(allCategory);
      }
      setFocused(null);
      setHover(null);
      if (pinned !== allCategory) {
        onValueChange?.(null, "escape");
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [hasActiveState, isControlled, onValueChange, pinned]);

  useClientLayoutEffect(() => {
    const cloud = cloudRef.current;
    if (!cloud) {
      return;
    }
    let previous = 0;
    const measure = () => {
      const width = cloud.clientWidth;
      if (width && width !== previous) {
        previous = width;
        setMetrics(
          width === desktopMetrics.width
            ? desktopMetrics
            : readMetrics(cloud, width)
        );
      }
    };
    measure();
    const onResize = () => flushSync(measure);
    window.addEventListener("resize", onResize);
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(cloud);
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    const cloud = cloudRef.current;
    if (!cloud) {
      return;
    }
    const syncPointer = () => {
      const point = pointerRef.current;
      if (!point) {
        return;
      }
      const hit = document.elementFromPoint(point.x, point.y);
      if (!cloud.contains(hit)) {
        pointerRef.current = null;
        resetLens(cloud);
        setHover((current) => (current?.source === "word" ? null : current));
        return;
      }
      const word = hit?.closest<HTMLElement>(`${wordSelector}[data-category]`);
      const category =
        word && cloud.contains(word) ? word.dataset["category"] : undefined;
      if (category) {
        setHover((current) =>
          current?.source === "word" && current.category !== category
            ? { category, source: "word" }
            : current
        );
      }
      if (!reducedMotion) {
        moveLens(cloud, point, metrics.compact);
      }
    };
    if (reducedMotion) {
      resetLens(cloud);
    }
    syncPointer();
    window.addEventListener("resize", syncPointer);
    window.addEventListener("scroll", syncPointer, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("resize", syncPointer);
      window.removeEventListener("scroll", syncPointer, true);
    };
  }, [metrics, reducedMotion]);

  const handlePointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") {
      return;
    }
    if (safeHover?.source === "filter") {
      setHover((current) => (current === safeHover ? null : current));
    }
    const point = { x: event.clientX, y: event.clientY };
    pointerRef.current = point;
    if (!reducedMotion) {
      moveLens(event.currentTarget, point, compact);
    }
  };

  const { className: tagCustomClassName, ...restTagProps } = tagProps ?? {};

  return (
    <div
      {...props}
      ref={rootRef}
      className={cn("@container/cloud font-mono", className)}
      data-slot="tag-cloud"
      style={{ ...desktopStyle, ...style }}
    >
      <div
        ref={cloudRef}
        className="group/cloud flex flex-col gap-x-(--tag-gap) gap-y-[8px] py-1.5 text-(length:--tag-size-4) @max-[530.5px]/cloud:gap-y-[5px] @max-[530.5px]/cloud:[--tag-compact:1] @max-[530.5px]/cloud:[--tag-core-gap:var(--tag-gap)] @max-[530.5px]/cloud:[--tag-gap:min(15px,var(--tag-width)*0.04)] @max-[530.5px]/cloud:[--tag-size-2:14px] @max-[530.5px]/cloud:[--tag-size-3:16px] @max-[530.5px]/cloud:[--tag-size-4:clamp(21px,var(--tag-width)*0.073,26px)] @max-[530.5px]/cloud:[--tag-width:100cqi] @max-[530.5px]/cloud:supports-[width:round(100cqi,1px)]:[--tag-width:round(100cqi,1px)] @max-[289.5px]/cloud:[--tag-gap:10px] @max-[289.5px]/cloud:[--tag-size-1:12px] @max-[289.5px]/cloud:[--tag-size-3:15px] @max-[245.5px]/cloud:[--tag-gap:7px] @max-[245.5px]/cloud:[--tag-size-1:11px] @max-[245.5px]/cloud:[--tag-size-2:12px] @max-[245.5px]/cloud:[--tag-size-3:13px] @max-[245.5px]/cloud:[--tag-size-4:18px]"
        data-slot="tag-cloud-words"
        onPointerEnter={handlePointer}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") {
            pointerRef.current = null;
            resetLens(event.currentTarget);
            setHover(null);
          }
        }}
        onPointerMove={handlePointer}
      >
        {lines.map((row) => (
          <div
            key={row.items.map((item) => item.key).join("|")}
            className="flex flex-wrap items-center justify-center gap-x-[inherit] gap-y-1.25 data-wide:gap-x-(--tag-core-gap)"
            data-wide={row.wide || undefined}
          >
            {row.items.map(
              ({ category, key, name, style: itemStyle, weight }) => (
                <TagCloudWord
                  key={key}
                  category={category}
                  className={cn(
                    weight === 1 &&
                      "py-0.5 text-(length:--tag-size-1) text-[color-mix(in_srgb,var(--muted-foreground)_35%,var(--tag-text))]",
                    weight === 2 &&
                      "py-0.5 text-(length:--tag-size-2) text-(--tag-text)",
                    weight === 3 &&
                      "py-0.5 text-(length:--tag-size-3) font-medium text-[color-mix(in_srgb,var(--foreground)_76%,var(--tag-text))]",
                    weight === 4 && "text-foreground py-[4px] font-medium",
                    "relative flex min-h-[25px] items-center leading-[1.2] whitespace-nowrap [--tag-text:color-mix(in_srgb,var(--foreground)_78%,var(--background))] hover:z-10",
                    isInteractive &&
                      "focus-visible:outline-ring cursor-pointer touch-manipulation rounded-sm focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors motion-reduce:transition-none",
                    isInteractive && tagCustomClassName
                  )}
                  emphasis={
                    isInteractive
                      ? getTagEmphasis(category, active, safeHover?.source)
                      : undefined
                  }
                  isInteractive={isInteractive}
                  itemStyle={itemStyle}
                  name={name}
                  onHoverWord={(nextCategory) =>
                    setHover({ category: nextCategory, source: "word" })
                  }
                  onSelect={select}
                  pinned={pinned}
                  restTagProps={restTagProps}
                  weight={weight}
                />
              )
            )}
          </div>
        ))}
      </div>
      {isInteractive && (
        <TagCloudFilters
          active={active}
          filterLabel={filterLabel}
          filterProps={filterProps}
          filters={filters}
          focused={safeFocused}
          onBlurGroup={() => setFocused(null)}
          onFocusFilter={(category) => {
            setHover(null);
            setFocused(category);
          }}
          onHoverFilter={(category) =>
            setHover(category === null ? null : { category, source: "filter" })
          }
          onSelect={select}
          pinned={pinned}
        />
      )}
    </div>
  );
};

export { TagCloud };
export type { TagCloudChangeReason, TagCloudProps };
export type {
  TagCloudGroup,
  TagCloudItem,
  TagWeight,
} from "@/lib/tag-cloud-layout";
