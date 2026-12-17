"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/utils";

const useClientLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const defaultSize = 16;
const defaultThickness = 2.25;
const minTopSpaceEm = 4.5;
const popoverMaxWidthRem = 18;

const parsePixels = (value: string) => Number(value.trim().replace(/px$/u, ""));

const defaultFormatLabel = (currentLength: number, maxLength: number) =>
  `used ${String(currentLength)} of ${String(maxLength)} allowed characters`;

type CharacterLimitIndicatorProps = Readonly<{
  className?: string | undefined;
  currentLength: number;
  formatLabel?:
    | ((currentLength: number, maxLength: number) => string)
    | undefined;
  maxLength: number;
  popoverClassName?: string | undefined;
  size?: number | undefined;
  thickness?: number | undefined;
}>;

type PopoverPlacement = Readonly<{
  align: "end" | "start";
  maxWidth: number | null;
  side: "bottom" | "top";
}>;

const defaultPlacement: PopoverPlacement = {
  align: "end",
  maxWidth: null,
  side: "top",
};

let closeActiveIndicator: (() => void) | null = null;

const VisibleCharacterLimitIndicator = ({
  className,
  currentLength,
  formatLabel = defaultFormatLabel,
  maxLength,
  popoverClassName,
  size = defaultSize,
  thickness = defaultThickness,
}: CharacterLimitIndicatorProps) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [placement, setPlacement] =
    useState<PopoverPlacement>(defaultPlacement);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();

  const open = hovered || pinned;

  const updatePlacement = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return;
    }

    const rootStyle = getComputedStyle(document.documentElement);
    const rootFontSize = parsePixels(rootStyle.fontSize) || 16;
    const scrollPaddingTop = parsePixels(rootStyle.scrollPaddingTop) || 0;
    const spaceAbove = rect.top - scrollPaddingTop;
    const spaceBelow = window.innerHeight - rect.bottom;
    const nextSide =
      spaceAbove < rootFontSize * minTopSpaceEm && spaceBelow > spaceAbove
        ? "bottom"
        : "top";

    const edgeMargin = rootFontSize;
    const preferredMaxWidth = Math.min(
      popoverMaxWidthRem * rootFontSize,
      Math.max(0, window.innerWidth - edgeMargin * 2)
    );
    const spaceLeft = rect.right - edgeMargin;
    const spaceRight = window.innerWidth - rect.left - edgeMargin;
    const nextAlign =
      spaceLeft < preferredMaxWidth && spaceRight > spaceLeft ? "start" : "end";
    const availableWidth = Math.floor(
      Math.min(preferredMaxWidth, nextAlign === "end" ? spaceLeft : spaceRight)
    );
    const nextMaxWidth = availableWidth > 0 ? availableWidth : null;

    setPlacement((current) =>
      current.side === nextSide &&
      current.align === nextAlign &&
      current.maxWidth === nextMaxWidth
        ? current
        : { align: nextAlign, maxWidth: nextMaxWidth, side: nextSide }
    );
  }, []);

  useClientLayoutEffect(() => {
    if (!open) {
      return;
    }

    const close = () => {
      setHovered(false);
      setPinned(false);
    };

    closeActiveIndicator?.();
    closeActiveIndicator = close;

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !event.isComposing &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        close();
      }
    };

    const onOutside = (event: Event) => {
      if (
        event.target instanceof Node &&
        containerRef.current?.contains(event.target)
      ) {
        return;
      }
      close();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("focusin", onOutside);
    window.addEventListener("resize", updatePlacement);
    return () => {
      if (closeActiveIndicator === close) {
        closeActiveIndicator = null;
      }
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("focusin", onOutside);
      window.removeEventListener("resize", updatePlacement);
    };
  }, [open, updatePlacement]);

  const clampedLength = Math.min(currentLength, maxLength);
  const isFull = currentLength >= maxLength;
  const label = formatLabel(currentLength, maxLength);
  const safeSize = Number.isFinite(size) && size > 0 ? size : defaultSize;
  const safeThickness = Math.min(
    Number.isFinite(thickness) && thickness > 0 ? thickness : defaultThickness,
    safeSize / 2
  );
  const center = safeSize / 2;
  const radius = (safeSize - safeThickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedLength / maxLength);

  const togglePinned = () => {
    if (pinned) {
      setPinned(false);
      setHovered(false);
      return;
    }
    updatePlacement();
    setPinned(true);
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative inline-flex items-center",
        open && "z-30",
        className
      )}
      data-slot="character-limit-indicator"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") {
          updatePlacement();
          setHovered(true);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") {
          setHovered(false);
        }
      }}
    >
      <span
        ref={triggerRef}
        aria-expanded={open}
        aria-label={open ? undefined : label}
        aria-labelledby={open ? popoverId : undefined}
        className="focus-visible:outline-ring relative inline-flex min-h-[28px] min-w-[28px] cursor-pointer touch-manipulation items-center justify-center rounded-full after:absolute after:top-1/2 after:[left:50%] after:size-[32px] after:-translate-1/2 focus-visible:outline-2 focus-visible:outline-offset-2"
        data-slot="character-limit-trigger"
        data-state={isFull ? "full" : "partial"}
        onClick={togglePinned}
        onKeyDown={(event) => {
          if (
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          ) {
            return;
          }
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (!event.repeat) {
              togglePinned();
            }
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setHovered(false);
            setPinned(false);
          }
        }}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Native button becomes disabled inside <fieldset disabled>, blocking count inspection.
        role="button"
        tabIndex={0}
      >
        <svg
          aria-hidden="true"
          className="-rotate-90"
          height={safeSize}
          viewBox={`0 0 ${String(safeSize)} ${String(safeSize)}`}
          width={safeSize}
        >
          <circle
            className="stroke-(--character-limit-track,color-mix(in_srgb,var(--muted-foreground)_80%,transparent)) forced-colors:stroke-[GrayText]"
            cx={center}
            cy={center}
            fill="none"
            r={radius}
            strokeWidth={safeThickness}
          />
          <circle
            className={cn(
              "motion-safe:transition-[stroke,stroke-dashoffset] motion-safe:duration-300 forced-colors:stroke-[CanvasText]",
              isFull
                ? "stroke-(--character-limit-limit,var(--destructive,var(--character-limit-fallback))) [--character-limit-fallback:#dc2626] dark:[--character-limit-fallback:#f87171]"
                : "stroke-(--character-limit-active,var(--primary,var(--foreground)))"
            )}
            cx={center}
            cy={center}
            fill="none"
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            strokeWidth={safeThickness}
          />
        </svg>
      </span>
      {open ? (
        <div
          className={cn(
            "border-border absolute z-30 w-max max-w-[min(18rem,calc(100vw-2rem))] rounded-md border bg-(--popover,var(--background)) px-2.5 py-1.5 text-xs leading-snug text-(--popover-foreground,var(--foreground)) shadow-sm before:absolute before:-inset-x-px before:h-[10px]",
            placement.side === "top"
              ? "bottom-[calc(100%+8px)] before:top-full"
              : "top-[calc(100%+8px)] before:bottom-full",
            placement.align === "end" ? "[right:0]" : "[left:0]",
            popoverClassName
          )}
          data-align={placement.align}
          data-side={placement.side}
          data-slot="character-limit-popover"
          id={popoverId}
          role="tooltip"
          style={
            placement.maxWidth === null
              ? undefined
              : { maxWidth: `${String(placement.maxWidth)}px` }
          }
        >
          {label}
        </div>
      ) : null}
    </div>
  );
};

const CharacterLimitIndicator = (props: CharacterLimitIndicatorProps) => {
  if (
    !Number.isFinite(props.maxLength) ||
    props.maxLength <= 0 ||
    !Number.isFinite(props.currentLength) ||
    props.currentLength <= 0
  ) {
    return null;
  }

  return <VisibleCharacterLimitIndicator {...props} />;
};

export type { CharacterLimitIndicatorProps };
export { CharacterLimitIndicator };
