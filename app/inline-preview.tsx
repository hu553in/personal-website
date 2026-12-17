"use client";

import type { SystemColorScheme } from "@ui-sdk/core";
import { usePreference } from "@ui-sdk/react/preferences";
import Image from "next/image";
import {
  createContext,
  use,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import { Link } from "@/components/link";
import { buttonClassName } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { CometProgress } from "@/registry/default/ui/comet-progress";

import type {
  ImagePreviewRun,
  LatencyPreviewRun,
  ListPreviewRun,
  PreviewImageSource,
  PreviewRun,
} from "./profile-data";
import { cometProgressDocumentation } from "./registry/comet-progress-documentation";
import { codeRegistry } from "./site-data";
import { colorScheme } from "./theme-toggle";

const cometProgressHref = `${codeRegistry.href}#${cometProgressDocumentation.id}`;
const loadingIndicatorDelayMs = 250;

type ImagePreviewStatus = "error" | "loaded" | "loading" | "slow";

const preloadedImages = new Set<string>();

const resolvePreviewImageSrc = (
  src: PreviewImageSource,
  resolved: SystemColorScheme
) => {
  if (typeof src === "string") {
    return src;
  }

  return resolved === "dark" ? src.dark : src.light;
};

const preloadPreviewImage = (src: PreviewImageSource) => {
  const url = resolvePreviewImageSrc(src, colorScheme.get().resolved);
  if (preloadedImages.has(url)) {
    return;
  }

  preloadedImages.add(url);
  const image = new window.Image();
  image.addEventListener(
    "error",
    () => {
      preloadedImages.delete(url);
    },
    { once: true }
  );
  image.src = url;
};

const previewImageStyle = (
  { height, maxWidthRem, width }: ImagePreviewRun,
  initialAvailableHeight: number | null
): React.CSSProperties => {
  const aspect = width / height;
  const fallbackHeight =
    initialAvailableHeight === null
      ? `calc(${maxWidthRem / aspect}rem + 2px)`
      : `${String(initialAvailableHeight)}px`;

  return {
    "--preview-width": `min(${maxWidthRem}rem, calc(max(0px, var(--available-height, ${fallbackHeight}) - 2px) * ${aspect} + 2px))`,
  } as React.CSSProperties;
};

const triggerClassNames = {
  inline: cn(
    buttonClassName,
    'group inline appearance-none text-start data-trailing:after:content-[attr(data-trailing)/""]'
  ),
  quiet: cn(
    buttonClassName,
    "hover:text-foreground data-open:text-foreground appearance-none whitespace-nowrap"
  ),
} as const;

const popoverContentClassNames: Readonly<Record<PreviewRun["kind"], string>> = {
  image:
    "w-(--preview-width) overflow-hidden has-data-[preview-status=loading]:max-h-(--available-height) has-data-[preview-status=loading]:min-w-[min(176px,var(--available-width))] has-data-[preview-status=loading]:overflow-y-auto has-[[role=alert]]:max-h-(--available-height) has-[[role=alert]]:w-[256px] has-[[role=alert]]:overflow-y-auto",
  latency: "max-h-(--available-height) w-64 overflow-y-auto",
  list: "max-h-(--available-height) w-72 overflow-y-auto",
};

const PreviewGroup = createContext<{
  active: string | null;
  setActive: React.Dispatch<React.SetStateAction<string | null>>;
} | null>(null);

const InlinePreviews = ({
  children,
}: Readonly<{ children: React.ReactNode }>) => {
  const [active, setActive] = useState<string | null>(null);
  const group = useMemo(() => ({ active, setActive }), [active]);

  return <PreviewGroup value={group}>{children}</PreviewGroup>;
};

const revealInScrollContainer = (
  container: HTMLElement,
  element: HTMLElement,
  margin = 0
) => {
  const elementRect = element.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const innerTop = containerRect.top + container.clientTop;
  const innerHeight =
    container.clientHeight > 0
      ? container.clientHeight
      : Math.max(0, containerRect.height - container.clientTop);
  const innerBottom = innerTop + innerHeight;
  const pad = Math.min(
    margin,
    Math.max(0, (innerHeight - elementRect.height) / 2)
  );
  if (elementRect.top < innerTop + pad) {
    container.scrollTop -= innerTop + pad - elementRect.top;
  } else if (elementRect.bottom > innerBottom - pad) {
    container.scrollTop += elementRect.bottom - (innerBottom - pad);
  }
};

const usePopoverLinkFocus = (
  triggerRef: React.RefObject<HTMLButtonElement | null>
) => {
  const focusCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => focusCleanupRef.current?.(), []);

  return {
    onBlur: () => {
      focusCleanupRef.current?.();
      focusCleanupRef.current = null;
    },
    onFocus: (event: React.FocusEvent<HTMLAnchorElement>) => {
      if (!event.currentTarget.matches(":focus-visible")) {
        return;
      }
      focusCleanupRef.current?.();
      focusCleanupRef.current = null;

      const link = event.currentTarget;
      const dialog = link.closest<HTMLElement>('[role="dialog"]');
      if (!dialog) {
        return;
      }

      const reveal = () => {
        if (!dialog.isConnected || document.activeElement !== link) {
          return;
        }
        revealInScrollContainer(dialog, link, 6);
      };

      const dialogRect = dialog.getBoundingClientRect();
      const triggerRect = triggerRef.current?.getBoundingClientRect();
      const offscreen =
        dialogRect.top < 0 ||
        dialogRect.bottom > window.innerHeight ||
        (triggerRect !== undefined &&
          (triggerRect.top < 0 || triggerRect.bottom > window.innerHeight));
      if (offscreen) {
        triggerRef.current?.scrollIntoView({
          behavior: "instant",
          block: "center",
        });
      }

      let firstFrame = 0;
      let secondFrame = 0;
      const observer = new ResizeObserver(reveal);
      observer.observe(dialog);
      reveal();
      firstFrame = requestAnimationFrame(() => {
        if (offscreen) {
          const settledTrigger = triggerRef.current?.getBoundingClientRect();
          if (
            settledTrigger &&
            (settledTrigger.top < 0 ||
              settledTrigger.bottom > window.innerHeight)
          ) {
            triggerRef.current?.scrollIntoView({
              behavior: "instant",
              block: "center",
            });
          }
        }
        reveal();
        secondFrame = requestAnimationFrame(reveal);
      });

      focusCleanupRef.current = () => {
        observer.disconnect();
        cancelAnimationFrame(firstFrame);
        cancelAnimationFrame(secondFrame);
      };
    },
  };
};

const LatencyPreview = ({
  afterMs,
  beforeMs,
  triggerRef,
}: LatencyPreviewRun &
  Readonly<{
    triggerRef: React.RefObject<HTMLButtonElement | null>;
  }>) => {
  const reducedMotion = useReducedMotion(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef<number | null>(null);
  const linkFocusProps = usePopoverLinkFocus(triggerRef);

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
    <div className="flex flex-col gap-2 px-3 py-2.5">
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
      <Link
        className="mono-meta scroll-my-[max(6px,0.375rem)] self-start leading-snug"
        href={cometProgressHref}
        {...linkFocusProps}
      >
        {cometProgressDocumentation.title}
      </Link>
    </div>
  );
};

const ImagePreviewBody = ({
  preview,
  src,
}: Readonly<{ preview: ImagePreviewRun; src: string }>) => {
  const [status, setStatus] = useState<ImagePreviewStatus>("loading");
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (status !== "loading") {
      return;
    }

    const image = imageRef.current;
    if (image?.complete) {
      setStatus(image.naturalWidth > 0 ? "loaded" : "error");
      return;
    }

    const timer = window.setTimeout(() => {
      setStatus((current) => (current === "loading" ? "slow" : current));
    }, loadingIndicatorDelayMs);
    return () => window.clearTimeout(timer);
  }, [status]);

  if (status === "error") {
    return (
      <p className="mono-meta px-[12px] py-[8px] leading-[20px]" role="alert">
        Unable to load the preview.
      </p>
    );
  }

  const isSlow = status === "slow";

  return (
    <div
      className={
        isSlow
          ? "grid grid-cols-[minmax(0,1fr)] place-items-center"
          : "relative"
      }
    >
      <Image
        ref={imageRef}
        alt={preview.alt}
        className={cn(
          "block h-auto w-[calc(var(--preview-width)-2px)] max-w-full",
          isSlow ? "col-start-1 row-start-1 opacity-0" : undefined
        )}
        height={preview.height}
        loading="eager"
        onError={() => setStatus("error")}
        onLoad={() => setStatus("loaded")}
        src={src}
        unoptimized
        width={preview.width}
      />
      <output
        aria-live="polite"
        className={
          isSlow
            ? "mono-meta bg-background pointer-events-none col-start-1 row-start-1 max-w-full px-[12px] py-[8px] text-center leading-[20px]"
            : "sr-only"
        }
        data-preview-status={isSlow ? "loading" : undefined}
      >
        {isSlow ? "Loading preview…" : ""}
      </output>
    </div>
  );
};

const ImagePreview = ({ preview }: Readonly<{ preview: ImagePreviewRun }>) => {
  const { resolved } = usePreference(colorScheme);
  const src = resolvePreviewImageSrc(preview.src, resolved);

  return <ImagePreviewBody key={src} preview={preview} src={src} />;
};

const ListPreview = ({
  preview,
  triggerRef,
}: Readonly<{
  preview: ListPreviewRun;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}>) => {
  const linkFocusProps = usePopoverLinkFocus(triggerRef);

  return (
    <div className="flex flex-col gap-4 px-3 py-2.5">
      {preview.groups.map((group) => (
        <div className="flex flex-col gap-1.5" key={group.label}>
          <p className="text-muted-foreground font-mono text-[11px] leading-snug">
            {group.label}
          </p>
          {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari/VoiceOver drops list semantics on markerless lists. */}
          <ul className="flex flex-col gap-2" role="list">
            {group.items.map((item) => (
              <li
                className="flex items-baseline justify-between gap-3"
                key={item.title}
              >
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                  <Link
                    className="text-foreground/90 decoration-muted-foreground/80 dark:decoration-muted-foreground/60 scroll-my-[max(6px,0.375rem)] text-[13px] leading-snug underline-offset-[3px]"
                    href={item.href}
                    {...linkFocusProps}
                  >
                    {item.title}
                  </Link>
                  {item.note ? (
                    <span className="text-muted-foreground font-mono text-[11px] leading-snug">
                      ({item.note})
                    </span>
                  ) : null}
                </span>
                <span className="text-muted-foreground shrink-0 font-mono text-[11px] leading-snug tabular-nums">
                  {item.meta}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};

const renderPreviewContent = (
  preview: PreviewRun,
  triggerRef: React.RefObject<HTMLButtonElement | null>
) => {
  if (preview.kind === "image") {
    return <ImagePreview preview={preview} />;
  }
  if (preview.kind === "list") {
    return <ListPreview preview={preview} triggerRef={triggerRef} />;
  }

  return <LatencyPreview {...preview} triggerRef={triggerRef} />;
};

const InlinePreviewTrigger = ({
  ariaLabel,
  preview,
  trailing,
  variant = "inline",
}: Readonly<{
  ariaLabel?: string;
  preview: PreviewRun;
  trailing?: string;
  variant?: keyof typeof triggerClassNames;
}>) => {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [initialAvailableHeight, setInitialAvailableHeight] = useState<
    number | null
  >(null);
  const group = use(PreviewGroup);
  if (!group) {
    throw new Error("InlinePreviewTrigger requires InlinePreviews");
  }
  const isOpen = group.active === id;
  const preload =
    preview.kind === "image"
      ? () => {
          preloadPreviewImage(preview.src);
        }
      : undefined;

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
          ((document.activeElement?.matches(":focus-visible") &&
            document.activeElement.closest('[role="dialog"]')) ||
            document.querySelector('#mobile-navigation [aria-expanded="true"]'))
        ) {
          details.cancel();
          return;
        }
        if (open && details.reason === "trigger-press") {
          triggerRef.current?.scrollIntoView({
            behavior: "instant",
            block: "nearest",
          });
        }
        if (open && preview.kind === "image") {
          const rect = triggerRef.current?.getBoundingClientRect();
          const viewportHeight =
            window.visualViewport?.height ?? window.innerHeight;
          setInitialAvailableHeight(
            rect
              ? Math.max(0, rect.top - 20, viewportHeight - rect.bottom - 20)
              : null
          );
        }
        if (!open && details.reason === "escape-key") {
          triggerRef.current?.scrollIntoView({
            behavior: "instant",
            block: "nearest",
          });
        }
        group.setActive((current) => {
          if (open) {
            return id;
          }
          return current === id ? null : current;
        });
      }}
    >
      <PopoverTrigger
        ref={triggerRef}
        {...(ariaLabel ? { "aria-label": ariaLabel } : {})}
        className={triggerClassNames[variant]}
        data-cuelume-tap=""
        data-trailing={variant === "inline" ? trailing : undefined}
        onFocus={(event) => {
          preload?.();
          if (event.currentTarget.matches(":focus-visible")) {
            event.currentTarget.scrollIntoView({
              behavior: "instant",
              block: "nearest",
            });
          }
        }}
        onPointerEnter={preload}
      >
        {variant === "inline" ? (
          <span className="group-hover:text-foreground group-hover:decoration-foreground group-data-open:text-foreground group-data-open:decoration-foreground decoration-muted-foreground underline underline-offset-4 motion-safe:transition-colors">
            {preview.label}
          </span>
        ) : (
          preview.label
        )}
      </PopoverTrigger>
      <PopoverContent
        className={cn(
          "focus-visible:outline-ring max-w-(--available-width,calc(100vw-24px)) rounded-md border shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2",
          popoverContentClassNames[preview.kind]
        )}
        collisionPadding={12}
        container={globalThis.document?.body}
        finalFocus={group.active && !isOpen ? "none" : "trigger"}
        initialFocus="content"
        onFocus={(event) => {
          if (
            event.target !== event.currentTarget ||
            !event.currentTarget.matches(":focus-visible")
          ) {
            return;
          }
          const rect = event.currentTarget.getBoundingClientRect();
          const navBottom =
            Number(
              getComputedStyle(
                document.documentElement
              ).scrollPaddingTop.replace(/px$/u, "")
            ) || 0;
          if (rect.top < navBottom || rect.bottom > window.innerHeight) {
            triggerRef.current?.scrollIntoView({
              behavior: "instant",
              block: "nearest",
            });
          }
        }}
        side="top"
        sideOffset={8}
        {...(preview.kind === "image"
          ? { style: previewImageStyle(preview, initialAvailableHeight) }
          : {})}
      >
        {renderPreviewContent(preview, triggerRef)}
      </PopoverContent>
    </Popover>
  );
};

export { InlinePreviews, InlinePreviewTrigger };
