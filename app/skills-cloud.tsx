"use client";

import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import "./skills-cloud.css";

import { Button } from "@/components/ui/button";
import { Toggle, ToggleGroup } from "@/components/ui/toggle";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { play } from "@/lib/sounds";

import type { SkillGroup, SkillWeight } from "./profile-data";
import type { SkillMetrics } from "./skills-layout";
import {
  desktopMetrics,
  layoutSkillsCloud,
  wideCoreGap,
} from "./skills-layout";

const desktopStyle = {
  "--skill-core-gap": `${wideCoreGap}px`,
  "--skill-gap": `${desktopMetrics.gap}px`,
  "--skill-size-1": `${desktopMetrics.sizes[1]}px`,
  "--skill-size-2": `${desktopMetrics.sizes[2]}px`,
  "--skill-size-3": `${desktopMetrics.sizes[3]}px`,
  "--skill-size-4": `${desktopMetrics.sizes[4]}px`,
} as React.CSSProperties;

const pixels = (value: string) => Number(value.replace("px", ""));

const readMetrics = (cloud: HTMLElement, width: number): SkillMetrics => {
  const style = getComputedStyle(cloud);
  const size = (weight: SkillWeight) =>
    pixels(style.getPropertyValue(`--skill-size-${weight}`));
  return {
    compact: style.getPropertyValue("--skill-compact").trim() === "1",
    gap: pixels(style.columnGap) || desktopMetrics.gap,
    sizes: {
      1: size(1),
      2: size(2),
      3: size(3),
      4: size(4) || pixels(style.fontSize),
    },
    width,
  };
};

type Hover = Readonly<{
  category: string;
  source: "filter" | "word";
}>;

type Point = Readonly<{
  x: number;
  y: number;
}>;

const resetLens = (cloud: HTMLDivElement) => {
  for (const word of cloud.querySelectorAll("button")) {
    word.style.removeProperty("--lens");
  }
};

const moveLens = (cloud: HTMLDivElement, point: Point, compact: boolean) => {
  const words = [...cloud.querySelectorAll("button")].map((word) => ({
    word,
    rect: word.getBoundingClientRect(),
  }));
  for (const { word, rect } of words) {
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

const SkillsCloud = ({
  groups,
}: Readonly<{ groups: readonly SkillGroup[] }>) => {
  const cloudRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<Point | null>(null);
  const [metrics, setMetrics] = useState(desktopMetrics);
  const [pinned, setPinned] = useState("all");
  const [focused, setFocused] = useState<string | null>(null);
  const [hover, setHover] = useState<Hover | null>(null);
  const reducedMotion = useReducedMotion();
  const { compact } = metrics;
  const lines = layoutSkillsCloud(groups, metrics);
  const active = hover?.category ?? focused ?? pinned;
  const categories = ["all", ...groups.map((group) => group.label)];

  useLayoutEffect(() => {
    const cloud = cloudRef.current;
    if (!cloud) {
      return;
    }
    let previous = 0;
    const measure = () => {
      const width = cloud.clientWidth;
      if (width && width !== previous) {
        previous = width;
        pointerRef.current = null;
        resetLens(cloud);
        setHover(null);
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
    const observer = new ResizeObserver(measure);
    observer.observe(cloud);
    return () => {
      window.removeEventListener("resize", onResize);
      observer.disconnect();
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
      const category =
        hit?.closest<HTMLElement>("[data-category]")?.dataset["category"];
      if (category) {
        setHover((current) =>
          current?.source === "word" && current.category !== category
            ? { category, source: "word" }
            : current
        );
      }
      if (!reducedMotion) {
        moveLens(cloud, point, compact);
      }
    };
    if (reducedMotion) {
      resetLens(cloud);
    } else {
      syncPointer();
    }
    window.addEventListener("resize", syncPointer);
    window.addEventListener("scroll", syncPointer, { passive: true });
    return () => {
      window.removeEventListener("resize", syncPointer);
      window.removeEventListener("scroll", syncPointer);
    };
  }, [compact, reducedMotion]);

  const handlePointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") {
      return;
    }
    if (hover?.source === "filter") {
      setHover((current) => (current === hover ? null : current));
    }
    const point = { x: event.clientX, y: event.clientY };
    pointerRef.current = point;
    if (!reducedMotion) {
      moveLens(event.currentTarget, point, compact);
    }
  };

  const select = (category: string) => {
    setPinned(category);
    setFocused(null);
    setHover(null);
  };

  useShortcut(
    "Escape",
    () => {
      if (pinned !== "all") {
        play("tick");
      }
      select("all");
    },
    { when: () => pinned !== "all" || focused !== null || hover !== null }
  );

  const emphasis = (category: string) => {
    if (active === "all") {
      return;
    }
    if (category === active) {
      return "highlight";
    }
    return hover?.source === "word" ? "muted" : "faded";
  };

  return (
    <div className="skill-cloud font-mono" style={desktopStyle}>
      <div
        ref={cloudRef}
        className="skill-words flex flex-col gap-x-(--skill-gap) py-1.5"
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
            key={row.items.map((item) => item.name).join("|")}
            className="flex flex-wrap items-center justify-center gap-x-[inherit] gap-y-1.25 data-wide:gap-x-(--skill-core-gap)"
            data-wide={row.wide || undefined}
          >
            {row.items.map(({ name, category, weight, style }) => (
              <Button
                key={name}
                aria-label={`${name}, ${category}`}
                aria-pressed={pinned === category}
                className="skill-word relative flex min-h-[25px] touch-manipulation items-center py-0.5 leading-[1.2] whitespace-nowrap hover:z-10 focus-visible:z-10 motion-reduce:transition-none"
                data-cuelume-toggle="tick"
                data-category={category}
                data-weight={weight}
                data-emphasis={emphasis(category)}
                style={style}
                onClick={() => select(pinned === category ? "all" : category)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && pinned === "all") {
                    setHover({ category, source: "word" });
                  }
                }}
                tabIndex={-1}
              >
                <span>{name}</span>
              </Button>
            ))}
          </div>
        ))}
      </div>
      <ToggleGroup
        aria-label="filter skills by category"
        className="skill-filters mono-meta mx-auto flex flex-wrap justify-center"
        value={[pinned]}
        onValueChange={([category = "all"], details) => {
          if (category === pinned) {
            details.cancel();
          }
          select(category);
        }}
      >
        {categories.map((category) => (
          <Toggle
            key={category}
            value={category}
            className="skill-filter touch-manipulation motion-reduce:transition-none"
            data-cuelume-toggle="tick"
            data-active={active === category || undefined}
            onBlur={() => setFocused(null)}
            onFocus={(event) => {
              if (event.currentTarget.matches(":focus-visible")) {
                setHover(null);
                setFocused(category);
              }
            }}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") {
                setHover({ category, source: "filter" });
              }
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") {
                setHover(null);
              }
            }}
          >
            {category}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
};

export { SkillsCloud };
