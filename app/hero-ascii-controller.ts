import type { RefObject } from "react";

import type {
  AsciiField,
  AsciiSource,
  AsciiVisualState,
  LensPoint,
} from "./hero-ascii";
import {
  applyRevealWave,
  createAsciiField,
  getAsciiGrid,
  getCoverRadius,
  getWaveSpeed,
  isSourceReady,
  renderAsciiFrame,
  sampleAsciiSource,
  stampBrushStroke,
  stepAsciiTrail,
} from "./hero-ascii";

type VideoFrameHost = HTMLVideoElement & {
  cancelVideoFrameCallback?: (handle: number) => void;
  requestVideoFrameCallback?: (callback: () => void) => number;
};

interface RevealWave {
  expanding: boolean;
  maxRadius: number;
  origin: LensPoint;
  radius: number;
}

type HeroAsciiState = Readonly<{
  pinned: boolean;
  reducedMotion: boolean;
  showVideo: boolean;
}>;

interface HeroAsciiControllerOptions {
  asciiToggleRef: RefObject<HTMLButtonElement | null>;
  canvas: HTMLCanvasElement;
  container: HTMLDivElement;
  controlsRef: RefObject<HTMLDivElement | null>;
  onUnavailable?: () => void;
  posterRef: RefObject<HTMLImageElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
}

interface HeroAsciiController {
  dispose: () => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerEnter: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onVideoChange: () => void;
  update: (next: HeroAsciiState) => void;
}

const fallbackVideoFrameIntervalMs = 32;
const maxPendingStrokePoints = 64;
const sizeChangeEpsilon = 0.5;

const createHeroAsciiController = ({
  asciiToggleRef,
  canvas,
  container,
  controlsRef,
  onUnavailable,
  posterRef,
  videoRef,
}: HeroAsciiControllerOptions): HeroAsciiController => {
  let state: HeroAsciiState = {
    pinned: false,
    reducedMotion: false,
    showVideo: false,
  };
  let disposed = false;
  let unavailable = false;
  let posterFailed = false;
  let isIntersecting = true;
  let hovering = false;
  let hoverPoint: LensPoint | null = null;
  let lastStampedPoint: LensPoint | null = null;
  const pendingPoints: (LensPoint | null)[] = [];
  let clientPointer: LensPoint | null = null;
  let sampleCanvas: HTMLCanvasElement | null = null;
  let containerRect: DOMRect | null = null;
  let size = { height: 0, width: 0 };
  let fieldSize = { height: 0, width: 0 };
  let lastRenderedGeometry = { dpr: 0, height: 0, width: 0 };
  let field: AsciiField | null = null;
  let cachedPixels: Uint8ClampedArray | null = null;
  let pixelsDirty = true;
  let visualState: AsciiVisualState | null = null;
  let wave: RevealWave | null = null;

  let animationFrame: number | null = null;
  let previousFrameTime: number | null = null;
  let resizeFrame: number | null = null;

  let videoFrameHandle: number | null = null;
  let videoFrameTarget: VideoFrameHost | null = null;
  let fallbackVideoFrame: number | null = null;
  let lastSampleAt = 0;

  const isPosterBroken = () => {
    if (posterFailed) {
      return true;
    }
    const currentPoster = posterRef.current;
    return Boolean(
      currentPoster &&
      currentPoster.complete &&
      currentPoster.naturalWidth === 0
    );
  };

  const hasMediaSource = () => state.showVideo || !isPosterBroken();

  const isViewportActive = () =>
    !disposed &&
    !unavailable &&
    hasMediaSource() &&
    isIntersecting &&
    !document.hidden;

  const measure = () => {
    const rect = container.getBoundingClientRect();
    containerRect = rect;
    if (rect.width > 0 && rect.height > 0) {
      size = { height: rect.height, width: rect.width };
    }
    return rect;
  };

  const getContainerRect = () => containerRect ?? measure();

  const getToggleOrigin = (): LensPoint => {
    const rect = getContainerRect();
    const toggleRect = asciiToggleRef.current?.getBoundingClientRect();
    if (
      toggleRect &&
      toggleRect.width > 0 &&
      rect.width > 0 &&
      rect.height > 0
    ) {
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

  const stampActiveHover = (activeField: AsciiField) => {
    if (!hovering || !hoverPoint || state.reducedMotion) {
      return false;
    }
    stampBrushStroke(
      activeField,
      lastStampedPoint,
      hoverPoint,
      size.width,
      size.height
    );
    lastStampedPoint = hoverPoint;
    return true;
  };

  const pushPendingPoint = (point: LensPoint) => {
    const previous =
      pendingPoints.length > 0 ? pendingPoints.at(-1) : lastStampedPoint;
    if (
      previous &&
      Math.abs(point.x - previous.x) <= sizeChangeEpsilon &&
      Math.abs(point.y - previous.y) <= sizeChangeEpsilon
    ) {
      return false;
    }
    if (pendingPoints.length >= maxPendingStrokePoints) {
      if (pendingPoints.at(-1) !== null) {
        pendingPoints[pendingPoints.length - 1] = point;
        return true;
      }
      pendingPoints.shift();
      lastStampedPoint = null;
    }
    pendingPoints.push(point);
    return true;
  };

  const projectFieldGeometry = (activeField: AsciiField) => {
    if (wave && size.width > 0 && size.height > 0) {
      const origin = getToggleOrigin();
      const maxRadius = getCoverRadius(origin, size.width, size.height);
      const radius = Math.min(maxRadius, Math.max(0, wave.radius));
      wave = { ...wave, maxRadius, origin, radius };
      activeField.heat.fill(wave.expanding ? 0 : 1);
      applyRevealWave(
        activeField,
        origin,
        radius,
        wave.expanding,
        size.width,
        size.height
      );
      if (!wave.expanding) {
        lastStampedPoint = null;
        pendingPoints.length = 0;
        stampActiveHover(activeField);
      }
      return;
    }

    if (visualState === "full") {
      activeField.heat.fill(1);
      return;
    }

    if (
      visualState === "lens" &&
      size.width > 0 &&
      size.height > 0 &&
      hovering &&
      hoverPoint &&
      !state.reducedMotion
    ) {
      activeField.heat.fill(0);
      pendingPoints.length = 0;
      lastStampedPoint = null;
      stampBrushStroke(activeField, null, hoverPoint, size.width, size.height);
      lastStampedPoint = hoverPoint;
    }
  };

  const ensureField = () => {
    if (size.width <= 0 || size.height <= 0) {
      measure();
    }
    const grid = getAsciiGrid(size.width || 592);
    const gridChanged =
      !field || field.cols !== grid.cols || field.rows !== grid.rows;
    const sizeChanged =
      size.width > 0 &&
      size.height > 0 &&
      (Math.abs(size.width - fieldSize.width) > sizeChangeEpsilon ||
        Math.abs(size.height - fieldSize.height) > sizeChangeEpsilon);

    if (gridChanged) {
      const initialHeat =
        visualState === "full" || (wave && !wave.expanding) ? 1 : 0;
      field = createAsciiField(grid, initialHeat);
      cachedPixels = null;
      pixelsDirty = true;
    }

    const activeField = field as AsciiField;
    if (gridChanged || sizeChanged) {
      fieldSize = { height: size.height, width: size.width };
      projectFieldGeometry(activeField);
    }

    return activeField;
  };

  const setCanvasState = (next: AsciiVisualState) => {
    if (next === visualState) {
      return;
    }
    visualState = next;
    const visible = next !== "hidden";
    canvas.style.opacity = visible ? "1" : "0";
    canvas.style.visibility = visible ? "visible" : "hidden";
    canvas.dataset["asciiState"] = next;
    if (!visible) {
      const context = canvas.getContext("2d");
      context?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const getActiveSource = (): AsciiSource | null => {
    const video = videoRef.current;
    if (state.showVideo && video && isSourceReady(video)) {
      return video;
    }
    const poster = posterRef.current;
    if (poster && isSourceReady(poster)) {
      return poster;
    }
    return null;
  };

  const stopAnimationLoop = () => {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
    previousFrameTime = null;
  };

  const stopVideoFrames = () => {
    if (videoFrameHandle !== null && videoFrameTarget) {
      videoFrameTarget.cancelVideoFrameCallback?.(videoFrameHandle);
      videoFrameHandle = null;
      videoFrameTarget = null;
    }
    if (fallbackVideoFrame !== null) {
      cancelAnimationFrame(fallbackVideoFrame);
      fallbackVideoFrame = null;
    }
  };

  const resetInteractionState = () => {
    hovering = false;
    hoverPoint = null;
    lastStampedPoint = null;
    pendingPoints.length = 0;
    clientPointer = null;
    wave = null;
  };

  const clearNoSource = () => {
    resetInteractionState();
    field?.heat.fill(0);
    cachedPixels = null;
    pixelsDirty = true;
    lastRenderedGeometry = { dpr: 0, height: 0, width: 0 };
    stopAnimationLoop();
    stopVideoFrames();
    setCanvasState("hidden");
  };

  const failUnavailable = () => {
    if (unavailable) {
      return;
    }
    unavailable = true;
    clearNoSource();
    onUnavailable?.();
  };

  const refreshPixels = (activeField: AsciiField, now: number) => {
    const source = getActiveSource();
    if (!source) {
      return cachedPixels;
    }
    sampleCanvas ??= document.createElement("canvas");
    const sample = sampleAsciiSource(sampleCanvas, source, activeField);
    if (sample.kind === "blocked") {
      failUnavailable();
      return null;
    }
    if (sample.kind === "ok") {
      cachedPixels = sample.pixels;
      pixelsDirty = false;
      lastSampleAt = now;
    }
    return cachedPixels;
  };

  const drawCurrentFrame = (fullFrame: boolean, now: number) => {
    if (unavailable) {
      return false;
    }
    if (size.width <= 0 || size.height <= 0) {
      measure();
    }
    if (size.width <= 0 || size.height <= 0) {
      return false;
    }

    const activeField = ensureField();
    const pixels =
      pixelsDirty || !cachedPixels
        ? refreshPixels(activeField, now)
        : cachedPixels;

    if (!pixels) {
      return false;
    }

    const dpr = window.devicePixelRatio || 1;
    const rendered = renderAsciiFrame(
      canvas,
      pixels,
      activeField,
      size.width,
      size.height,
      dpr,
      fullFrame ? undefined : activeField.heat
    );
    if (rendered) {
      lastRenderedGeometry = { dpr, height: size.height, width: size.width };
    } else {
      failUnavailable();
    }
    return rendered;
  };

  const shouldTrackVideo = () => {
    if (!isViewportActive() || !state.showVideo) {
      return false;
    }
    if (
      visualState === "hidden" &&
      animationFrame === null &&
      !wave &&
      !state.pinned
    ) {
      return false;
    }
    const video = videoRef.current;
    return Boolean(
      video &&
      isSourceReady(video) &&
      video.readyState >= 3 &&
      !video.paused &&
      !video.ended
    );
  };

  const scheduleVideoFrames = () => {
    if (!shouldTrackVideo()) {
      stopVideoFrames();
      return;
    }

    const video = videoRef.current as VideoFrameHost | null;
    if (!video) {
      stopVideoFrames();
      return;
    }

    if (typeof video.requestVideoFrameCallback === "function") {
      if (videoFrameHandle !== null && videoFrameTarget === video) {
        return;
      }
      stopVideoFrames();
      videoFrameTarget = video;
      videoFrameHandle = video.requestVideoFrameCallback(() => {
        videoFrameHandle = null;
        videoFrameTarget = null;
        if (!shouldTrackVideo()) {
          return;
        }
        pixelsDirty = true;
        // When rAF is idle (settled full-frame or stationary lens), draw directly on video frames.
        if (
          animationFrame === null &&
          visualState &&
          visualState !== "hidden"
        ) {
          drawCurrentFrame(visualState === "full", performance.now());
        }
        scheduleVideoFrames();
      });
      return;
    }

    // While the brush/wave rAF loop is active, it already polls at fallbackVideoFrameIntervalMs.
    if (animationFrame !== null || fallbackVideoFrame !== null) {
      return;
    }

    const tickFallback = (now: number) => {
      fallbackVideoFrame = null;
      if (!shouldTrackVideo() || animationFrame !== null) {
        return;
      }
      if (
        visualState &&
        visualState !== "hidden" &&
        now - lastSampleAt >= fallbackVideoFrameIntervalMs
      ) {
        pixelsDirty = true;
        drawCurrentFrame(visualState === "full", now);
      }
      if (shouldTrackVideo() && animationFrame === null) {
        fallbackVideoFrame = requestAnimationFrame(tickFallback);
      }
    };
    fallbackVideoFrame = requestAnimationFrame(tickFallback);
  };

  const advanceWaveFrame = (
    activeField: AsciiField,
    activeWave: RevealWave,
    elapsed: number
  ): Readonly<{ keepAnimating: boolean; nextState: AsciiVisualState }> => {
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
      wave = null;
      return { keepAnimating: false, nextState: "full" };
    }

    if (!activeWave.expanding && (!anyVisible || activeWave.radius <= 0)) {
      wave = null;
      if (stampActiveHover(activeField)) {
        return { keepAnimating: true, nextState: "lens" };
      }
      activeField.heat.fill(0);
      return { keepAnimating: false, nextState: "hidden" };
    }

    if (!activeWave.expanding) {
      stampActiveHover(activeField);
    }
    return { keepAnimating: true, nextState: "lens" };
  };

  const advanceTrailFrame = (
    activeField: AsciiField,
    elapsed: number,
    isFirstFrame: boolean
  ): Readonly<{
    changed: boolean;
    keepAnimating: boolean;
    nextState: AsciiVisualState;
  }> => {
    if (state.pinned) {
      activeField.heat.fill(1);
      pendingPoints.length = 0;
      return { changed: true, keepAnimating: false, nextState: "full" };
    }

    const activePoint =
      hovering && hoverPoint && !state.reducedMotion ? hoverPoint : null;
    let strokePoints: readonly (LensPoint | null)[] = pendingPoints;
    if (pendingPoints.length === 0 && activePoint) {
      strokePoints = [activePoint];
    }

    const { anyVisible, changed } = stepAsciiTrail(
      activeField,
      lastStampedPoint,
      strokePoints,
      elapsed,
      size.width,
      size.height
    );
    lastStampedPoint = activePoint
      ? (strokePoints.at(-1) ?? activePoint)
      : null;
    pendingPoints.length = 0;

    if (!anyVisible) {
      return { changed, keepAnimating: false, nextState: "hidden" };
    }

    // Keep animating while cooling without a pointer, until a positive elapsed step runs
    // (including quantized rAF clocks), or while any cell's heat is still changing.
    return {
      changed,
      keepAnimating: !activePoint || isFirstFrame || elapsed <= 0 || changed,
      nextState: "lens",
    };
  };

  const tickAnimation = (now: number) => {
    animationFrame = null;
    if (!isViewportActive()) {
      previousFrameTime = null;
      return;
    }

    const isFirstFrame = previousFrameTime === null;
    const elapsed =
      previousFrameTime === null ? 0 : (now - previousFrameTime) / 1000;
    previousFrameTime = now;

    const activeField = ensureField();
    const video = videoRef.current as VideoFrameHost | null;
    if (
      shouldTrackVideo() &&
      video &&
      typeof video.requestVideoFrameCallback !== "function" &&
      now - lastSampleAt >= fallbackVideoFrameIntervalMs
    ) {
      pixelsDirty = true;
    }

    let keepAnimating = false;
    let nextState: AsciiVisualState = "hidden";
    let shouldDraw = false;

    if (wave) {
      ({ keepAnimating, nextState } = advanceWaveFrame(
        activeField,
        wave,
        elapsed
      ));
      shouldDraw = nextState !== "hidden";
    } else {
      const trail = advanceTrailFrame(activeField, elapsed, isFirstFrame);
      ({ keepAnimating, nextState } = trail);
      shouldDraw =
        nextState !== "hidden" &&
        (trail.changed || pixelsDirty || visualState !== nextState);
    }

    if (shouldDraw) {
      drawCurrentFrame(nextState === "full", now);
      if (unavailable) {
        return;
      }
    }
    setCanvasState(nextState);

    if (keepAnimating && isViewportActive()) {
      animationFrame = requestAnimationFrame(tickAnimation);
    } else {
      previousFrameTime = null;
    }

    scheduleVideoFrames();
  };

  const startAnimationLoop = () => {
    if (!isViewportActive() || animationFrame !== null) {
      return;
    }
    if (fallbackVideoFrame !== null) {
      cancelAnimationFrame(fallbackVideoFrame);
      fallbackVideoFrame = null;
    }
    previousFrameTime = null;
    animationFrame = requestAnimationFrame(tickAnimation);
  };

  const isInsideControls = (target: EventTarget | null) =>
    target instanceof Node && Boolean(controlsRef.current?.contains(target));

  const enterHoverLens = () => {
    if (
      unavailable ||
      !hasMediaSource() ||
      !hovering ||
      !hoverPoint ||
      state.reducedMotion ||
      state.pinned ||
      wave
    ) {
      return;
    }

    const activeField = ensureField();
    const strokePoints =
      pendingPoints.length > 0 ? pendingPoints : [hoverPoint];
    let cursor = lastStampedPoint;
    for (const point of strokePoints) {
      if (!point) {
        cursor = null;
        continue;
      }
      stampBrushStroke(activeField, cursor, point, size.width, size.height);
      cursor = point;
    }
    lastStampedPoint = cursor;
    pendingPoints.length = 0;
    pixelsDirty = true;
    if (isViewportActive()) {
      drawCurrentFrame(false, performance.now());
      if (unavailable) {
        return;
      }
    }
    setCanvasState("lens");
    startAnimationLoop();
    scheduleVideoFrames();
  };

  const stopHover = () => {
    if (!hovering) {
      return;
    }
    hovering = false;
    hoverPoint = null;
    clientPointer = null;
    if (visualState === "lens" && !wave && !state.pinned) {
      // Flush any buffered in-hero movement before lifting the pen so fast exits finish their stroke.
      if (pendingPoints.length > 0) {
        if (pendingPoints.at(-1) !== null) {
          pendingPoints.push(null);
        }
      } else {
        lastStampedPoint = null;
      }
      startAnimationLoop();
      return;
    }
    lastStampedPoint = null;
    pendingPoints.length = 0;
  };

  const syncPointerPosition = () => {
    if (!clientPointer || !hovering || !hasMediaSource()) {
      return;
    }

    const rect = getContainerRect();
    const inside =
      clientPointer.x >= rect.left &&
      clientPointer.x <= rect.right &&
      clientPointer.y >= rect.top &&
      clientPointer.y <= rect.bottom;
    const hit = inside
      ? document.elementFromPoint(clientPointer.x, clientPointer.y)
      : null;

    if (!inside || isInsideControls(hit)) {
      stopHover();
      return;
    }

    const nextPoint = {
      x: clientPointer.x - rect.left,
      y: clientPointer.y - rect.top,
    };
    hoverPoint = nextPoint;
    if (!state.pinned && !wave && pushPendingPoint(nextPoint)) {
      startAnimationLoop();
    }
  };

  const applyPinnedTransition = (pinned: boolean) => {
    measure();
    const origin = getToggleOrigin();
    const maxRadius = getCoverRadius(origin, size.width, size.height);
    const startRadius = wave
      ? Math.min(maxRadius, Math.max(0, wave.radius))
      : null;
    lastStampedPoint = null;
    pendingPoints.length = 0;

    if (pinned) {
      wave = {
        expanding: true,
        maxRadius,
        origin,
        radius: startRadius ?? 0,
      };
      pixelsDirty = true;
      startAnimationLoop();
      scheduleVideoFrames();
      return;
    }

    if (visualState === "hidden" && (!wave || wave.radius <= 0)) {
      wave = null;
      stopAnimationLoop();
      if (hovering && hoverPoint && !state.reducedMotion) {
        enterHoverLens();
        return;
      }
      scheduleVideoFrames();
      return;
    }

    wave = {
      expanding: false,
      maxRadius,
      origin,
      radius: startRadius ?? maxRadius,
    };
    pixelsDirty = true;
    startAnimationLoop();
    scheduleVideoFrames();
  };

  const reconcilePinnedState = () => {
    if (
      disposed ||
      unavailable ||
      !hasMediaSource() ||
      !state.pinned ||
      visualState !== "hidden" ||
      wave
    ) {
      return false;
    }

    if (state.reducedMotion) {
      const activeField = ensureField();
      activeField.heat.fill(1);
      pixelsDirty = true;
      if (isViewportActive()) {
        drawCurrentFrame(true, performance.now());
        if (unavailable) {
          return true;
        }
      }
      setCanvasState("full");
      scheduleVideoFrames();
      return true;
    }

    applyPinnedTransition(true);
    return true;
  };

  const update = (next: HeroAsciiState) => {
    if (unavailable) {
      return;
    }
    const previous = state;
    state = next;
    const pinnedChanged = next.pinned !== previous.pinned;
    const showVideoChanged = next.showVideo !== previous.showVideo;

    if (showVideoChanged) {
      stopVideoFrames();
      pixelsDirty = true;
    }

    if (next.reducedMotion) {
      resetInteractionState();
      stopAnimationLoop();

      const activeField = ensureField();
      if (next.pinned && hasMediaSource()) {
        activeField.heat.fill(1);
        pixelsDirty = true;
        if (isViewportActive()) {
          drawCurrentFrame(true, performance.now());
          if (unavailable) {
            return;
          }
        }
        setCanvasState("full");
      } else {
        activeField.heat.fill(0);
        setCanvasState("hidden");
      }
      scheduleVideoFrames();
      return;
    }

    if (!hasMediaSource()) {
      clearNoSource();
      return;
    }

    if (pinnedChanged) {
      applyPinnedTransition(next.pinned);
      return;
    }

    if (reconcilePinnedState()) {
      return;
    }

    if (showVideoChanged) {
      if (visualState && visualState !== "hidden" && isViewportActive()) {
        drawCurrentFrame(visualState === "full", performance.now());
      }
      scheduleVideoFrames();
    }
  };

  const setHoverFromEvent = (
    event: React.PointerEvent<HTMLDivElement>,
    refreshRect: boolean
  ) => {
    if (
      unavailable ||
      !hasMediaSource() ||
      event.pointerType !== "mouse" ||
      state.reducedMotion
    ) {
      return;
    }

    if (isInsideControls(event.target)) {
      stopHover();
      return;
    }

    const rect = refreshRect ? measure() : getContainerRect();
    const nextPoint = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    hovering = true;
    hoverPoint = nextPoint;
    clientPointer = { x: event.clientX, y: event.clientY };

    if (state.pinned || wave) {
      lastStampedPoint = null;
      pendingPoints.length = 0;
      return;
    }

    const queued = pushPendingPoint(nextPoint);
    if (visualState === "hidden") {
      enterHoverLens();
      return;
    }
    if (queued) {
      startAnimationLoop();
    }
    scheduleVideoFrames();
  };

  const handlePointerExit = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") {
      return;
    }
    stopHover();
  };

  const syncViewportActivity = () => {
    if (isViewportActive()) {
      if (reconcilePinnedState()) {
        return;
      }
      if (wave || visualState === "lens") {
        pixelsDirty = true;
        startAnimationLoop();
      } else if (visualState === "full") {
        pixelsDirty = true;
        drawCurrentFrame(true, performance.now());
      }
      scheduleVideoFrames();
    } else {
      stopAnimationLoop();
      stopVideoFrames();
    }
  };

  const runResize = () => {
    resizeFrame = null;
    if (disposed || unavailable) {
      return;
    }
    measure();
    syncPointerPosition();
    const currentDpr = window.devicePixelRatio || 1;
    const geometryChanged =
      Math.abs(size.width - lastRenderedGeometry.width) > sizeChangeEpsilon ||
      Math.abs(size.height - lastRenderedGeometry.height) > sizeChangeEpsilon ||
      currentDpr !== lastRenderedGeometry.dpr;
    if (geometryChanged && visualState && visualState !== "hidden") {
      ensureField();
      pixelsDirty = true;
      if (isViewportActive()) {
        drawCurrentFrame(visualState === "full", performance.now());
      }
    }
  };

  const scheduleResize = () => {
    if (disposed || resizeFrame !== null) {
      return;
    }
    resizeFrame = requestAnimationFrame(runResize);
  };

  const handleScroll = () => {
    containerRect = null;
    if (!clientPointer || !hovering) {
      return;
    }
    measure();
    syncPointerPosition();
  };

  setCanvasState("hidden");

  const resizeObserver =
    typeof ResizeObserver === "function"
      ? new ResizeObserver(scheduleResize)
      : null;
  resizeObserver?.observe(container);

  const intersectionObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          const entry = entries.at(-1);
          if (!entry) {
            return;
          }
          ({ isIntersecting } = entry);
          syncViewportActivity();
        })
      : null;
  intersectionObserver?.observe(container);

  const poster = posterRef.current;
  const onPosterLoad = () => {
    posterFailed = false;
    pixelsDirty = true;
    if (reconcilePinnedState()) {
      return;
    }
    if (visualState && visualState !== "hidden" && isViewportActive()) {
      drawCurrentFrame(visualState === "full", performance.now());
    }
  };
  const onPosterError = () => {
    posterFailed = true;
    if (!state.showVideo) {
      clearNoSource();
    }
  };
  poster?.addEventListener("load", onPosterLoad);
  poster?.addEventListener("error", onPosterError);

  const redrawOnFontsReady = async () => {
    await document.fonts?.ready;
    if (
      !disposed &&
      visualState &&
      visualState !== "hidden" &&
      isViewportActive()
    ) {
      drawCurrentFrame(visualState === "full", performance.now());
    }
  };
  void redrawOnFontsReady();

  window.addEventListener("blur", stopHover);
  window.addEventListener("resize", scheduleResize);
  window.addEventListener("scroll", handleScroll, { passive: true });
  document.addEventListener("visibilitychange", syncViewportActivity);

  return {
    dispose: () => {
      disposed = true;
      stopAnimationLoop();
      stopVideoFrames();
      if (resizeFrame !== null) {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = null;
      }
      poster?.removeEventListener("load", onPosterLoad);
      poster?.removeEventListener("error", onPosterError);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("blur", stopHover);
      window.removeEventListener("resize", scheduleResize);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", syncViewportActivity);
    },
    onPointerCancel: handlePointerExit,
    onPointerEnter: (event) => setHoverFromEvent(event, true),
    onPointerLeave: handlePointerExit,
    onPointerMove: (event) => setHoverFromEvent(event, false),
    onVideoChange: () => {
      pixelsDirty = true;
      if (visualState && visualState !== "hidden" && isViewportActive()) {
        drawCurrentFrame(visualState === "full", performance.now());
      }
      scheduleVideoFrames();
    },
    update,
  };
};

export { createHeroAsciiController };
export type { HeroAsciiController };
