"use client";

import Image from "next/image";
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { inlineLinkClassName } from "@/components/link";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { CometProgress } from "@/registry/default/ui/comet-progress";

import type { LatencyPreviewRun, PreviewRun } from "./profile-data";

const PreviewGroup = createContext<{
  active: PreviewRun | null;
  setActive: (preview: PreviewRun | null) => void;
} | null>(null);

const InlinePreviews = ({
  children,
}: Readonly<{ children: React.ReactNode }>) => {
  const [active, setActive] = useState<PreviewRun | null>(null);
  const group = useMemo(() => ({ active, setActive }), [active]);

  return <PreviewGroup value={group}>{children}</PreviewGroup>;
};

const LatencyPreview = ({ beforeMs, afterMs }: LatencyPreviewRun) => {
  const reducedMotion = useReducedMotion(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    let frame: number;
    const step = (now: number) => {
      startedAt.current ??= now;
      const elapsedMs = now - startedAt.current;
      setElapsed(elapsedMs);
      if (elapsedMs < beforeMs) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [beforeMs, reducedMotion]);

  return (
    <div className="flex flex-col gap-2 px-3 py-2">
      {(["before", "after"] as const).map((label) => {
        const duration = label === "before" ? beforeMs : afterMs;
        return (
          <div className="flex flex-col gap-1" key={label}>
            <div className="mono-meta flex justify-between leading-snug">
              <span>{label}</span>
              <span>
                {duration >= 1000
                  ? `${String(duration / 1000)} s`
                  : `${String(duration)} ms`}
              </span>
            </div>
            <CometProgress
              aria-hidden={reducedMotion}
              aria-label={label}
              max={reducedMotion ? beforeMs : duration}
              motion="manual"
              value={reducedMotion ? duration : elapsed}
            />
          </div>
        );
      })}
    </div>
  );
};

const InlinePreviewTrigger = ({
  preview,
}: Readonly<{ preview: PreviewRun }>) => {
  const group = use(PreviewGroup);
  if (!group) {
    throw new Error("InlinePreviewTrigger requires InlinePreviews");
  }
  const isOpen = group.active === preview;

  return (
    <Popover
      closeDelay={150}
      delay={150}
      openOnHover
      open={isOpen}
      onOpenChange={(open, details) => {
        if (
          open &&
          details.reason === "trigger-hover" &&
          document.activeElement?.matches('[role="dialog"]:focus-visible')
        ) {
          details.cancel();
          return;
        }
        group.setActive(open ? preview : null);
      }}
    >
      <PopoverTrigger
        className={cn(
          inlineLinkClassName,
          "data-open:text-foreground data-open:decoration-foreground dark:data-open:decoration-foreground inline appearance-none text-start"
        )}
        data-cuelume-toggle="tick"
      >
        {preview.label}
      </PopoverTrigger>
      <PopoverContent
        className={cn(
          "focus-visible:outline-ring max-w-(--available-width) rounded-md border shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2",
          preview.kind === "photo"
            ? "w-[min(15rem,var(--available-height,20rem)*0.75)] overflow-hidden"
            : "max-h-(--available-height) w-64 overflow-y-auto"
        )}
        collisionPadding={12}
        container={globalThis.document?.body}
        finalFocus={group.active && !isOpen ? "none" : "trigger"}
        side="top"
        sideOffset={8}
      >
        {preview.kind === "photo" ? (
          <Image
            alt={preview.label}
            className="bg-muted block h-auto w-full"
            height={1280}
            loading="eager"
            src={preview.src}
            unoptimized
            width={960}
          />
        ) : (
          <LatencyPreview {...preview} />
        )}
      </PopoverContent>
    </Popover>
  );
};

export { InlinePreviews, InlinePreviewTrigger };
