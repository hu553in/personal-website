import type {
  AsciiField,
  AsciiFullBackground,
  AsciiMode,
  AsciiVisualState,
  LensPoint,
} from "./ascii-media-renderer";
import {
  applyRevealWave,
  defaultAsciiBackground,
  defaultFontFamily,
  getWaveSpeed,
} from "./ascii-media-renderer";

interface RevealWave {
  expanding: boolean;
  maxRadius: number;
  origin: LensPoint;
  radius: number;
}

type AsciiMediaState = Readonly<{
  fullBackground: AsciiFullBackground;
  mode: AsciiMode;
  pinned: boolean;
  reducedMotion: boolean;
  showVideo: boolean;
}>;

const stepRevealWave = ({
  activeField,
  activeWave,
  elapsed,
  size,
  stampActiveHover,
}: Readonly<{
  activeField: AsciiField;
  activeWave: RevealWave;
  elapsed: number;
  size: Size;
  stampActiveHover: (field: AsciiField) => boolean;
}>): Readonly<{
  finished: boolean;
  keepAnimating: boolean;
  nextState: AsciiVisualState;
}> => {
  const direction = activeWave.expanding ? 1 : -1;
  activeWave.radius = Math.min(
    activeWave.maxRadius,
    Math.max(
      0,
      activeWave.radius +
        direction * getWaveSpeed(activeWave.maxRadius) * elapsed
    )
  );
  const { allFull, anyVisible } = applyRevealWave(
    activeField,
    activeWave.origin,
    activeWave.radius,
    activeWave.expanding,
    size.width,
    size.height
  );

  if (
    activeWave.expanding &&
    (allFull || activeWave.radius >= activeWave.maxRadius)
  ) {
    activeField.heat.fill(1);
    return { finished: true, keepAnimating: false, nextState: "full" };
  }

  if (!activeWave.expanding && (!anyVisible || activeWave.radius <= 0)) {
    if (stampActiveHover(activeField)) {
      return { finished: true, keepAnimating: true, nextState: "lens" };
    }
    activeField.heat.fill(0);
    return { finished: true, keepAnimating: false, nextState: "hidden" };
  }

  if (!activeWave.expanding) {
    stampActiveHover(activeField);
  }
  return { finished: false, keepAnimating: true, nextState: "lens" };
};

type VideoFrameHost = HTMLVideoElement & {
  cancelVideoFrameCallback?: (handle: number) => void;
  requestVideoFrameCallback?: (callback: () => void) => number;
};

interface Size {
  height: number;
  width: number;
}

const fallbackVideoFrameIntervalMs = 32;
const maxPendingStrokePoints = 64;
const sizeChangeEpsilon = 0.5;

const readContainerStyles = (
  container: HTMLDivElement,
  canvas: HTMLCanvasElement
) => ({
  backgroundColor: getComputedStyle(canvas).color || defaultAsciiBackground,
  fontFamily: getComputedStyle(container).fontFamily || defaultFontFamily,
});

const isPosterBroken = (
  poster: HTMLImageElement | null,
  posterFailed: boolean
) => posterFailed || Boolean(poster?.complete && poster.naturalWidth === 0);

const isInsideControls = (
  controls: HTMLDivElement | null,
  target: EventTarget | null
) => target instanceof Node && Boolean(controls?.contains(target));

const resolveToggleOrigin = (
  rect: DOMRect,
  toggle: HTMLButtonElement | null,
  size: Size
): LensPoint => {
  const toggleRect = toggle?.getBoundingClientRect();
  if (toggleRect && toggleRect.width > 0 && rect.width > 0 && rect.height > 0) {
    return {
      x: toggleRect.left - rect.left + toggleRect.width / 2,
      y: toggleRect.top - rect.top + toggleRect.height / 2,
    };
  }
  return {
    x: Math.max(0, size.width - 24),
    y: Math.max(0, size.height - 24),
  };
};

const enqueuePendingPoint = (
  pendingPoints: (LensPoint | null)[],
  lastStampedPoint: LensPoint | null,
  point: LensPoint
): Readonly<{ queued: boolean; resetLastStamped: boolean }> => {
  const previous =
    pendingPoints.length > 0 ? pendingPoints.at(-1) : lastStampedPoint;
  if (
    previous &&
    Math.abs(point.x - previous.x) <= sizeChangeEpsilon &&
    Math.abs(point.y - previous.y) <= sizeChangeEpsilon
  ) {
    return { queued: false, resetLastStamped: false };
  }
  let resetLastStamped = false;
  if (pendingPoints.length >= maxPendingStrokePoints) {
    if (pendingPoints.at(-1) !== null) {
      pendingPoints[pendingPoints.length - 1] = point;
      return { queued: true, resetLastStamped: false };
    }
    pendingPoints.shift();
    resetLastStamped = true;
  }
  pendingPoints.push(point);
  return { queued: true, resetLastStamped };
};

const createVideoFrameScheduler = ({
  getVideo,
  isAnimating,
  onFallbackTick,
  onVideoFrame,
  shouldTrackVideo,
}: Readonly<{
  getVideo: () => VideoFrameHost | null;
  isAnimating: () => boolean;
  onFallbackTick: (now: number) => void;
  onVideoFrame: () => void;
  shouldTrackVideo: () => boolean;
}>) => {
  let videoFrameHandle: number | null = null;
  let videoFrameTarget: VideoFrameHost | null = null;
  let fallbackVideoFrame: number | null = null;
  let lastSampleAt = 0;

  const stopFallback = () => {
    if (fallbackVideoFrame !== null) {
      cancelAnimationFrame(fallbackVideoFrame);
      fallbackVideoFrame = null;
    }
  };

  const stop = () => {
    if (videoFrameHandle !== null && videoFrameTarget) {
      videoFrameTarget.cancelVideoFrameCallback?.(videoFrameHandle);
      videoFrameHandle = null;
      videoFrameTarget = null;
    }
    stopFallback();
  };

  const schedule = () => {
    if (!shouldTrackVideo()) {
      stop();
      return;
    }

    const video = getVideo();
    if (!video) {
      stop();
      return;
    }

    if (typeof video.requestVideoFrameCallback === "function") {
      if (videoFrameHandle !== null && videoFrameTarget === video) {
        return;
      }
      stop();
      videoFrameTarget = video;
      videoFrameHandle = video.requestVideoFrameCallback(() => {
        videoFrameHandle = null;
        videoFrameTarget = null;
        if (!shouldTrackVideo()) {
          return;
        }
        onVideoFrame();
        schedule();
      });
      return;
    }

    if (isAnimating() || fallbackVideoFrame !== null) {
      return;
    }

    const tickFallback = (now: number) => {
      fallbackVideoFrame = null;
      if (!shouldTrackVideo() || isAnimating()) {
        return;
      }
      if (now - lastSampleAt >= fallbackVideoFrameIntervalMs) {
        onFallbackTick(now);
      }
      if (shouldTrackVideo() && !isAnimating()) {
        fallbackVideoFrame = requestAnimationFrame(tickFallback);
      }
    };
    fallbackVideoFrame = requestAnimationFrame(tickFallback);
  };

  return {
    isFallbackSampleDue: (now: number) => {
      const video = getVideo();
      return Boolean(
        video &&
        typeof video.requestVideoFrameCallback !== "function" &&
        now - lastSampleAt >= fallbackVideoFrameIntervalMs
      );
    },
    markSampled: (now: number) => {
      lastSampleAt = now;
    },
    schedule,
    stop,
    stopFallback,
  };
};

const observeAsciiMediaEnvironment = ({
  container,
  onBlur,
  onFontsReady,
  onIntersectionChange,
  onPosterError,
  onPosterLoad,
  onResize,
  onScroll,
  onStyleChange,
  onVisibilityChange,
  poster,
}: Readonly<{
  container: HTMLDivElement;
  onBlur: () => void;
  onFontsReady: () => void;
  onIntersectionChange: (isIntersecting: boolean) => void;
  onPosterError: () => void;
  onPosterLoad: () => void;
  onResize: () => void;
  onScroll: () => void;
  onStyleChange: () => void;
  onVisibilityChange: () => void;
  poster: HTMLImageElement | null;
}>) => {
  const resizeObserver =
    typeof ResizeObserver === "function" ? new ResizeObserver(onResize) : null;
  resizeObserver?.observe(container);

  const intersectionObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          const entry = entries.at(-1);
          if (entry) {
            onIntersectionChange(entry.isIntersecting);
          }
        })
      : null;
  intersectionObserver?.observe(container);

  const styleObserver =
    typeof MutationObserver === "function"
      ? new MutationObserver(onStyleChange)
      : null;
  if (styleObserver) {
    for (
      let ancestor: HTMLElement | null = container;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      styleObserver.observe(ancestor, {
        attributeFilter: ["class", "data-color-scheme", "data-theme", "style"],
        attributes: true,
      });
    }
  }

  const colorScheme =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
  colorScheme?.addEventListener("change", onStyleChange);

  poster?.addEventListener("load", onPosterLoad);
  poster?.addEventListener("error", onPosterError);

  const watchFonts = async () => {
    await document.fonts?.ready;
    onFontsReady();
  };
  void watchFonts();

  window.addEventListener("blur", onBlur);
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);

  return () => {
    poster?.removeEventListener("load", onPosterLoad);
    poster?.removeEventListener("error", onPosterError);
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    styleObserver?.disconnect();
    colorScheme?.removeEventListener("change", onStyleChange);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScroll, true);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
};

export {
  createVideoFrameScheduler,
  enqueuePendingPoint,
  isInsideControls,
  isPosterBroken,
  observeAsciiMediaEnvironment,
  readContainerStyles,
  resolveToggleOrigin,
  sizeChangeEpsilon,
  stepRevealWave,
};
export type { AsciiMediaState, RevealWave, Size, VideoFrameHost };
