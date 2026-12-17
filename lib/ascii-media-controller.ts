import type { RefObject } from "react";

import type {
  AsciiField,
  AsciiSource,
  AsciiVisualState,
  LensPoint,
} from "./ascii-media-renderer";
import {
  applyRevealWave,
  createAsciiField,
  defaultAsciiBackground,
  defaultFontFamily,
  getAsciiGrid,
  getCoverRadius,
  isSourceReady,
  renderAsciiFrame,
  sampleAsciiSource,
  stampBrushStroke,
  stepAsciiTrail,
} from "./ascii-media-renderer";
import type {
  AsciiMediaState,
  RevealWave,
  Size,
  VideoFrameHost,
} from "./ascii-media-runtime";
import {
  createVideoFrameScheduler,
  enqueuePendingPoint,
  isInsideControls,
  isPosterBroken,
  observeAsciiMediaEnvironment,
  readContainerStyles,
  resolveToggleOrigin,
  sizeChangeEpsilon,
  stepRevealWave,
} from "./ascii-media-runtime";

interface AsciiMediaControllerOptions {
  asciiToggleRef: RefObject<HTMLButtonElement | null>;
  canvas: HTMLCanvasElement;
  container: HTMLDivElement;
  controlsRef: RefObject<HTMLDivElement | null>;
  onUnavailable?: () => void;
  posterRef: RefObject<HTMLImageElement | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
}

interface AsciiMediaController {
  dispose: () => void;
  onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerEnter: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerLeave: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onVideoChange: () => void;
  update: (next: AsciiMediaState) => void;
}

const createAsciiMediaController = ({
  asciiToggleRef,
  canvas,
  container,
  controlsRef,
  onUnavailable,
  posterRef,
  videoRef,
}: AsciiMediaControllerOptions): AsciiMediaController => {
  let state: AsciiMediaState = {
    fullBackground: "same",
    mode: "adaptive",
    pinned: false,
    reducedMotion: false,
    showVideo: false,
  };
  let initialized = false;
  let snapOnReconcile = false;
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
  let size: Size = { height: 0, width: 0 };
  let fieldSize: Size = { height: 0, width: 0 };
  let lastRenderedGeometry = { dpr: 0, height: 0, width: 0 };
  let field: AsciiField | null = null;
  let cachedPixels: Uint8ClampedArray | null = null;
  let pixelsDirty = true;
  let visualState: AsciiVisualState | null = null;
  let wave: RevealWave | null = null;
  let backgroundColor = defaultAsciiBackground;
  let fontFamily = defaultFontFamily;

  let animationFrame: number | null = null;
  let previousFrameTime: number | null = null;
  let resizeFrame: number | null = null;

  const syncComputedStyles = () => {
    const next = readContainerStyles(container, canvas);
    const changed =
      next.backgroundColor !== backgroundColor ||
      next.fontFamily !== fontFamily;
    ({ backgroundColor, fontFamily } = next);
    return changed;
  };

  const hasMediaSource = () =>
    state.showVideo || !isPosterBroken(posterRef.current, posterFailed);

  const isViewportActive = () =>
    !disposed &&
    !unavailable &&
    hasMediaSource() &&
    isIntersecting &&
    !document.hidden;

  const measure = () => {
    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      size = { height: rect.height, width: rect.width };
    }
    return rect;
  };

  const getToggleOrigin = () => {
    const rect = measure();
    return resolveToggleOrigin(rect, asciiToggleRef.current, size);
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
    const grid = getAsciiGrid(size.width || 592, size.height || undefined);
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
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const getActiveSource = (): AsciiSource | null => {
    const video = videoRef.current;
    const poster = posterRef.current;
    const readyPoster = poster && isSourceReady(poster) ? poster : null;
    if (state.showVideo && video && isSourceReady(video)) {
      if (
        readyPoster &&
        video.paused &&
        video.currentTime === 0 &&
        (video.played?.length ?? 0) === 0
      ) {
        return readyPoster;
      }
      return video;
    }
    return readyPoster;
  };

  const stopAnimationLoop = () => {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
    previousFrameTime = null;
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
    videoFrames.stop();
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
      videoFrames.markSampled(now);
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
    let phase: "full" | "lens" | "wave" = "lens";
    if (fullFrame) {
      phase = "full";
    } else if (wave) {
      phase = "wave";
    }
    const rendered = renderAsciiFrame(
      canvas,
      pixels,
      activeField,
      size.width,
      size.height,
      dpr,
      fullFrame ? undefined : activeField.heat,
      {
        backgroundColor,
        fontFamily,
        fullBackground: state.fullBackground,
        mode: state.mode,
        phase,
      }
    );
    if (rendered) {
      lastRenderedGeometry = { dpr, height: size.height, width: size.width };
    } else {
      failUnavailable();
    }
    return rendered;
  };

  const videoFrames = createVideoFrameScheduler({
    getVideo: () => videoRef.current as VideoFrameHost | null,
    isAnimating: () => animationFrame !== null,
    onFallbackTick: (now) => {
      if (visualState && visualState !== "hidden") {
        pixelsDirty = true;
        drawCurrentFrame(visualState === "full", now);
      }
    },
    onVideoFrame: () => {
      pixelsDirty = true;
      if (animationFrame === null && visualState && visualState !== "hidden") {
        drawCurrentFrame(visualState === "full", performance.now());
      }
    },
    shouldTrackVideo,
  });

  const redrawVisibleFrame = () => {
    if (visualState && visualState !== "hidden" && isViewportActive()) {
      drawCurrentFrame(visualState === "full", performance.now());
    }
  };

  const snapFullFrame = () => {
    const activeField = ensureField();
    activeField.heat.fill(1);
    pixelsDirty = true;
    if (isViewportActive()) {
      drawCurrentFrame(true, performance.now());
      if (unavailable) {
        return;
      }
    }
    setCanvasState("full");
    videoFrames.schedule();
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
    const strokePoints: readonly (LensPoint | null)[] =
      pendingPoints.length === 0 && activePoint ? [activePoint] : pendingPoints;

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
    if (shouldTrackVideo() && videoFrames.isFallbackSampleDue(now)) {
      pixelsDirty = true;
    }

    let keepAnimating = false;
    let nextState: AsciiVisualState = "hidden";
    let shouldDraw = false;

    if (wave) {
      const waveStep = stepRevealWave({
        activeField,
        activeWave: wave,
        elapsed,
        size,
        stampActiveHover,
      });
      if (waveStep.finished) {
        wave = null;
      }
      ({ keepAnimating, nextState } = waveStep);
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

    videoFrames.schedule();
  };

  const startAnimationLoop = () => {
    if (!isViewportActive() || animationFrame !== null) {
      return;
    }
    videoFrames.stopFallback();
    previousFrameTime = null;
    animationFrame = requestAnimationFrame(tickAnimation);
  };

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
    videoFrames.schedule();
  };

  const stopHover = () => {
    if (!hovering) {
      return;
    }
    hovering = false;
    hoverPoint = null;
    clientPointer = null;
    if (visualState === "lens" && !wave && !state.pinned) {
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

  const pushPoint = (point: LensPoint) => {
    const result = enqueuePendingPoint(pendingPoints, lastStampedPoint, point);
    if (result.resetLastStamped) {
      lastStampedPoint = null;
    }
    return result.queued;
  };

  const syncPointerPosition = () => {
    if (!clientPointer || !hovering || !hasMediaSource()) {
      return;
    }

    const rect = measure();
    const inside =
      clientPointer.x >= rect.left &&
      clientPointer.x <= rect.right &&
      clientPointer.y >= rect.top &&
      clientPointer.y <= rect.bottom;
    const hit = inside
      ? document.elementFromPoint(clientPointer.x, clientPointer.y)
      : null;

    if (
      !inside ||
      (hit !== null && !container.contains(hit)) ||
      isInsideControls(controlsRef.current, hit)
    ) {
      stopHover();
      return;
    }

    const nextPoint = {
      x: clientPointer.x - rect.left,
      y: clientPointer.y - rect.top,
    };
    hoverPoint = nextPoint;
    if (!state.pinned && !wave && pushPoint(nextPoint)) {
      startAnimationLoop();
    }
  };

  const applyPinnedTransition = (pinned: boolean) => {
    snapOnReconcile = false;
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
      videoFrames.schedule();
      return;
    }

    if (visualState === "hidden" && (!wave || wave.radius <= 0)) {
      wave = null;
      stopAnimationLoop();
      if (hovering && hoverPoint && !state.reducedMotion) {
        enterHoverLens();
        return;
      }
      videoFrames.schedule();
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
    videoFrames.schedule();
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

    if (state.reducedMotion || snapOnReconcile) {
      snapOnReconcile = false;
      snapFullFrame();
      return true;
    }

    applyPinnedTransition(true);
    return true;
  };

  const update = (next: AsciiMediaState) => {
    if (unavailable) {
      return;
    }
    const firstUpdate = !initialized;
    initialized = true;
    const previous = state;
    state = next;
    const pinnedChanged = next.pinned !== previous.pinned;
    const showVideoChanged = next.showVideo !== previous.showVideo;
    const styleChanged =
      next.mode !== previous.mode ||
      next.fullBackground !== previous.fullBackground;

    if (showVideoChanged) {
      videoFrames.stop();
      pixelsDirty = true;
    }
    if (!next.pinned) {
      snapOnReconcile = false;
    }
    if (next.reducedMotion) {
      resetInteractionState();
      stopAnimationLoop();
      if (next.pinned && hasMediaSource()) {
        snapFullFrame();
        return;
      }
      ensureField().heat.fill(0);
      setCanvasState("hidden");
      videoFrames.schedule();
      return;
    }
    if (!hasMediaSource()) {
      if (firstUpdate && next.pinned) {
        snapOnReconcile = true;
      }
      clearNoSource();
      return;
    }
    if (firstUpdate && next.pinned) {
      snapFullFrame();
      return;
    }
    if (pinnedChanged) {
      applyPinnedTransition(next.pinned);
      return;
    }
    if (reconcilePinnedState()) {
      return;
    }
    if (showVideoChanged || styleChanged) {
      redrawVisibleFrame();
      if (showVideoChanged) {
        videoFrames.schedule();
      }
    }
  };

  const setHoverFromEvent = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      unavailable ||
      !hasMediaSource() ||
      event.pointerType !== "mouse" ||
      state.reducedMotion
    ) {
      return;
    }
    if (isInsideControls(controlsRef.current, event.target)) {
      stopHover();
      return;
    }

    const rect = measure();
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

    const queued = pushPoint(nextPoint);
    if (visualState === "hidden") {
      enterHoverLens();
      return;
    }
    if (queued) {
      startAnimationLoop();
    }
    videoFrames.schedule();
  };

  const handlePointerExit = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") {
      stopHover();
    }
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
      videoFrames.schedule();
    } else {
      stopAnimationLoop();
      videoFrames.stop();
    }
  };

  const syncLayout = () => {
    if (disposed || unavailable) {
      return;
    }
    measure();
    syncPointerPosition();
    const stylesChanged = syncComputedStyles();
    const currentDpr = window.devicePixelRatio || 1;
    const geometryChanged =
      Math.abs(size.width - lastRenderedGeometry.width) > sizeChangeEpsilon ||
      Math.abs(size.height - lastRenderedGeometry.height) > sizeChangeEpsilon ||
      currentDpr !== lastRenderedGeometry.dpr;
    if (
      (geometryChanged || stylesChanged) &&
      visualState &&
      visualState !== "hidden"
    ) {
      if (geometryChanged) {
        ensureField();
        pixelsDirty = true;
      }
      redrawVisibleFrame();
    }
  };

  const runResize = () => {
    resizeFrame = null;
    syncLayout();
  };

  const scheduleResize = () => {
    if (!disposed && resizeFrame === null) {
      resizeFrame = requestAnimationFrame(runResize);
    }
  };

  syncComputedStyles();
  setCanvasState("hidden");

  const disposeEnvironment = observeAsciiMediaEnvironment({
    container,
    onBlur: stopHover,
    onFontsReady: () => {
      if (!disposed) {
        syncComputedStyles();
        redrawVisibleFrame();
      }
    },
    onIntersectionChange: (nextIntersecting) => {
      isIntersecting = nextIntersecting;
      syncViewportActivity();
    },
    onPosterError: () => {
      posterFailed = true;
      if (!state.showVideo) {
        clearNoSource();
      }
    },
    onPosterLoad: () => {
      posterFailed = false;
      pixelsDirty = true;
      if (!reconcilePinnedState()) {
        redrawVisibleFrame();
      }
    },
    onResize: scheduleResize,
    onScroll: syncPointerPosition,
    onStyleChange: syncLayout,
    onVisibilityChange: syncViewportActivity,
    poster: posterRef.current,
  });

  return {
    dispose: () => {
      disposed = true;
      stopAnimationLoop();
      videoFrames.stop();
      if (resizeFrame !== null) {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = null;
      }
      disposeEnvironment();
    },
    onPointerCancel: handlePointerExit,
    onPointerEnter: setHoverFromEvent,
    onPointerLeave: handlePointerExit,
    onPointerMove: setHoverFromEvent,
    onVideoChange: () => {
      pixelsDirty = true;
      redrawVisibleFrame();
      videoFrames.schedule();
    },
    update,
  };
};

export { createAsciiMediaController };
export type { AsciiMediaController };
