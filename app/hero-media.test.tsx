import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAsciiMediaController } from "@/lib/ascii-media-controller";

import { HeroMedia } from "./hero-media";

let reducedMotion = false;
let notifyMotionChange = () => {};
const removeEventListener = vi.fn();

const makeRect = (left: number, top: number, width: number, height: number) =>
  ({
    bottom: top + height,
    height,
    left,
    right: left + width,
    toJSON: () => ({}),
    top,
    width,
    x: left,
    y: top,
  }) as DOMRect;

const createRafQueue = () => {
  let nextId = 1;
  const callbacks = new Map<number, FrameRequestCallback>();

  vi.spyOn(window, "requestAnimationFrame").mockImplementation((handler) => {
    const id = nextId;
    nextId += 1;
    callbacks.set(id, handler);
    return id;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    callbacks.delete(id);
  });

  const flush = (now: number) => {
    const batch = [...callbacks.entries()];
    callbacks.clear();
    for (const [, handler] of batch) {
      handler(now);
    }
  };

  const flushUntilIdle = (start: number, step = 32, maxFrames = 120) => {
    for (let i = 0; i < maxFrames && callbacks.size > 0; i += 1) {
      flush(start + i * step);
    }
    expect(callbacks.size).toBe(0);
  };

  return {
    flush,
    flushUntilIdle,
    pendingCount: () => callbacks.size,
  };
};

const installCanvasMock = () => {
  const sampledSources: string[] = [];
  const drawnGlyphXs: number[] = [];
  const lastFrameGlyphXs: number[] = [];
  const lastFrameGlyphYs: number[] = [];
  let frameDraws = 0;

  const mockContext = {
    clearRect: vi.fn(),
    drawImage: vi.fn((source: Element) => {
      sampledSources.push(source.tagName);
    }),
    fillRect: vi.fn(),
    fillStyle: "",
    fillText: vi.fn((_text: string, x: number, y: number) => {
      drawnGlyphXs.push(x);
      lastFrameGlyphXs.push(x);
      lastFrameGlyphYs.push(y);
    }),
    font: "",
    getImageData: vi.fn(
      (_x: number, _y: number, width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4).fill(220),
      })
    ),
    setTransform: vi.fn(() => {
      frameDraws += 1;
      lastFrameGlyphXs.length = 0;
      lastFrameGlyphYs.length = 0;
    }),
    textAlign: "start",
    textBaseline: "alphabetic",
  };

  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    mockContext as unknown as CanvasRenderingContext2D
  );

  return {
    drawnGlyphXs,
    getFrameDraws: () => frameDraws,
    lastFrameGlyphXs,
    lastFrameGlyphYs,
    mockContext,
    resetMetrics: () => {
      sampledSources.length = 0;
      drawnGlyphXs.length = 0;
      lastFrameGlyphXs.length = 0;
      lastFrameGlyphYs.length = 0;
      frameDraws = 0;
    },
    sampledSources,
  };
};

const getHeroStage = (container: HTMLElement) =>
  container.querySelector('[data-slot="ascii-media"]') as HTMLDivElement;

const markPosterReady = (container: HTMLElement) => {
  const poster = container.querySelector("img") as HTMLImageElement;
  Object.defineProperty(poster, "complete", {
    configurable: true,
    value: true,
  });
  Object.defineProperty(poster, "naturalWidth", {
    configurable: true,
    value: 832,
  });
  return poster;
};

const markVideoReady = (
  video: HTMLVideoElement,
  options: Readonly<{ error?: MediaError | null; paused?: boolean }> = {}
) => {
  Object.defineProperty(video, "readyState", { configurable: true, value: 4 });
  Object.defineProperty(video, "videoWidth", {
    configurable: true,
    value: 832,
  });
  Object.defineProperty(video, "error", {
    configurable: true,
    value: options.error ?? null,
  });
  vi.spyOn(video, "paused", "get").mockReturnValue(options.paused ?? false);
};

describe(HeroMedia, () => {
  let canvasMock: ReturnType<typeof installCanvasMock>;

  beforeEach(() => {
    reducedMotion = false;
    removeEventListener.mockClear();
    canvasMock = installCanvasMock();
    // Match real browsers where an unloaded image starts with complete = false instead of happy-dom's default true.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      false
    );
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          addEventListener: (_event: string, listener: () => void) => {
            if (query === "(prefers-reduced-motion: reduce)") {
              notifyMotionChange = listener;
            }
          },
          matches:
            query === "(prefers-reduced-motion: reduce)"
              ? reducedMotion
              : false,
          removeEventListener,
        }) as unknown as MediaQueryList
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("server-renders a static poster without video, canvas, or controls", () => {
    const html = renderToString(<HeroMedia />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const poster = doc.querySelector("img");
    expect(poster?.getAttribute("alt")).toBe("");
    expect(poster?.getAttribute("src")).toBeTruthy();
    expect(poster?.getAttribute("srcset")).toBeNull();
    expect(doc.querySelector("video")).toBeNull();
    expect(doc.querySelector("canvas")).toBeNull();
    expect(doc.querySelector("button")).toBeNull();
    const registryLink = doc.querySelector('a[href="/registry#ascii-media"]');
    expect(registryLink?.textContent).toBe("ASCII media");
    expect(registryLink?.querySelector("svg")).toBeNull();
  });

  it("reuses the exact poster asset URL for both img and video", () => {
    const { container } = render(<HeroMedia />);
    const posterSrc = container.querySelector("img")?.getAttribute("src");
    const video = container.querySelector("video");
    expect(posterSrc).toBeTruthy();
    expect(video?.getAttribute("poster")).toBe(posterSrc);
  });

  it("does not mount video for reduced motion and follows preference changes", () => {
    reducedMotion = true;
    const { container, unmount } = render(<HeroMedia />);
    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelector("video")).toBeNull();

    act(() => {
      reducedMotion = false;
      notifyMotionChange();
    });
    const video = container.querySelector("video");
    expect(video?.autoplay).toBeTruthy();
    expect(video?.muted).toBeTruthy();

    act(() => {
      reducedMotion = true;
      notifyMotionChange();
    });
    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelector("video")).toBeNull();
    unmount();
    expect(removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function)
    );
  });

  it("resets video readiness and controls when reduced motion is toggled", () => {
    const { container } = render(<HeroMedia />);
    const poster = container.querySelector("img");
    const video = container.querySelector("video") as HTMLVideoElement;
    fireEvent.loadedData(video);
    fireEvent.play(video);
    expect(video.style.opacity).toBe("1");
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();

    act(() => {
      reducedMotion = true;
      notifyMotionChange();
    });
    expect(container.querySelector("video")).toBeNull();
    act(() => {
      reducedMotion = false;
      notifyMotionChange();
    });
    const replacement = container.querySelector("video") as HTMLVideoElement;
    expect(replacement).not.toBe(video);
    expect(replacement.style.opacity).toBe("0");
    expect(screen.getByRole("button", { name: "play animation" })).toBeTruthy();
    expect(container.querySelector("img")).toBe(poster);
    fireEvent.loadedData(replacement);
    fireEvent.play(replacement);
    expect(replacement.style.opacity).toBe("1");
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();
  });

  it("keeps the same poster while the first video frame loads", () => {
    reducedMotion = true;
    const { container } = render(<HeroMedia />);
    const poster = container.querySelector("img");
    act(() => {
      reducedMotion = false;
      notifyMotionChange();
    });
    const video = container.querySelector("video") as HTMLVideoElement;
    expect(container.querySelector("img")).toBe(poster);
    expect(video.style.opacity).toBe("0");
    fireEvent.loadedData(video);
    expect(video.style.opacity).toBe("1");
    fireEvent.pause(video);
    expect(video.style.opacity).toBe("1");
    fireEvent.loadStart(video);
    expect(video.style.opacity).toBe("0");
    expect(container.querySelector("img")).toBe(poster);
  });

  it("syncs playback control immediately when autoplay already started before mount", () => {
    vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockReturnValue(
      false
    );
    vi.spyOn(HTMLMediaElement.prototype, "ended", "get").mockReturnValue(false);
    vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(
      4
    );

    const { container } = render(<HeroMedia />);
    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video.style.opacity).toBe("1");
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();
  });

  it("lets visitors pause and resume with the control reflecting playback", async () => {
    const { container } = render(<HeroMedia />);
    const video = container.querySelector("video") as HTMLVideoElement;
    let paused = false;
    vi.spyOn(video, "paused", "get").mockImplementation(() => paused);
    const pause = vi.spyOn(video, "pause").mockImplementation(() => {
      paused = true;
      fireEvent.pause(video);
    });
    const play = vi.spyOn(video, "play").mockImplementation(() => {
      paused = false;
      fireEvent.play(video);
      return Promise.resolve();
    });
    fireEvent.play(video);
    fireEvent.click(screen.getByRole("button", { name: "pause animation" }));
    expect(pause).toHaveBeenCalledOnce();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "play animation" }));
      await Promise.resolve();
    });
    expect(play).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();

    fireEvent.click(video);
    expect(pause).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "play animation" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(video);
      await Promise.resolve();
    });
    expect(play).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "pause animation" }));
    play.mockRejectedValueOnce(new Error("Playback blocked"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "play animation" }));
      await Promise.resolve();
    });
    expect(screen.getByRole("button", { name: "play animation" })).toBeTruthy();
  });

  it("keeps the MP4 fallback available when WebM fails and falls back to the poster on full video error", () => {
    const { container } = render(<HeroMedia />);
    const sources = container.querySelectorAll("source");
    fireEvent.error(sources.item(0));
    expect(container.querySelector("video")).not.toBeNull();
    expect(container.querySelector("img")).not.toBeNull();

    fireEvent.error(sources.item(1));
    expect(container.querySelector("img")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /animation/u })).toBeNull();
    expect(screen.getByRole("button", { name: "ASCII mode" })).toBeTruthy();
  });

  it("enables instant ASCII toggle under reduced motion while ignoring hover", () => {
    reducedMotion = true;
    const { container } = render(<HeroMedia />);
    const hero = getHeroStage(container);
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    markPosterReady(container);
    vi.spyOn(hero, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 592, 330)
    );

    expect(canvas.dataset["asciiState"]).toBe("hidden");
    // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- Visible UI acronym, not a text-encoding argument.
    expect(toggle.textContent).toBe("ASCII");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(toggle.getAttribute("title")).toBe("show ASCII mode");

    fireEvent.pointerEnter(hero, {
      clientX: 160,
      clientY: 120,
      pointerType: "mouse",
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.getAttribute("title")).toBe("hide ASCII mode");
    expect(canvas.dataset["asciiState"]).toBe("full");
    expect(canvas.style.opacity).toBe("1");
    expect(canvas.style.visibility).toBe("visible");
    expect(canvasMock.getFrameDraws()).toBeGreaterThan(0);

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(canvas.dataset["asciiState"]).toBe("hidden");
    expect(canvas.style.opacity).toBe("0");
    expect(canvas.style.visibility).toBe("hidden");
  });

  it("hides ASCII mode when poster permanently fails without a working video, while keeping video-backed ASCII working", () => {
    // Already-broken poster before mount under reduced motion hides ASCII immediately.
    reducedMotion = true;
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true
    );
    const { container: preFailedContainer, unmount: unmountPreFailed } = render(
      <HeroMedia />
    );
    expect(preFailedContainer.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
    unmountPreFailed();

    // Runtime poster error under reduced motion disables ASCII; enabling motion recovers it via video.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      false
    );
    const { container } = render(<HeroMedia />);
    const poster = container.querySelector("img") as HTMLImageElement;
    expect(screen.getByRole("button", { name: "ASCII mode" })).toBeTruthy();

    fireEvent.error(poster);
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();

    // Turning off reduced motion brings back video, so ASCII is available again until video also fails.
    act(() => {
      reducedMotion = false;
      notifyMotionChange();
    });
    expect(screen.getByRole("button", { name: "ASCII mode" })).toBeTruthy();

    const video = container.querySelector("video") as HTMLVideoElement;
    fireEvent.error(video);
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
  });

  it("hides ASCII toggle and canvas when 2D canvas context or pixel readback is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const { container, unmount } = render(<HeroMedia />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
    expect(screen.getByRole("button", { name: /animation/u })).toBeTruthy();
    unmount();

    // Runtime readback block (e.g. tainted source after 1x1 probe passed) disables ASCII without looping.
    const raf = createRafQueue();
    canvasMock = installCanvasMock();
    const { container: secondContainer } = render(<HeroMedia />);
    const hero = getHeroStage(secondContainer);
    const video = secondContainer.querySelector("video") as HTMLVideoElement & {
      cancelVideoFrameCallback?: (handle: number) => void;
      requestVideoFrameCallback?: (callback: () => void) => number;
    };
    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    markPosterReady(secondContainer);
    markVideoReady(video, { paused: false });
    vi.spyOn(hero, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 592, 330)
    );
    const requestVideoFrameCallback = vi.fn(() => 99);
    const cancelVideoFrameCallback = vi.fn();
    video.requestVideoFrameCallback = requestVideoFrameCallback;
    video.cancelVideoFrameCallback = cancelVideoFrameCallback;

    canvasMock.mockContext.getImageData.mockImplementation(() => {
      throw new DOMException("Canvas readback blocked", "SecurityError");
    });
    canvasMock.mockContext.getImageData.mockClear();

    fireEvent.click(toggle);
    act(() => {
      raf.flush(16);
    });

    expect(canvasMock.mockContext.getImageData).toHaveBeenCalledOnce();
    expect(canvasMock.getFrameDraws()).toBe(0);
    expect(raf.pendingCount()).toBe(0);
    expect(cancelVideoFrameCallback).toHaveBeenCalledWith(99);
    expect(secondContainer.querySelector("canvas")).toBeNull();
    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
  });

  it("paints a trail, reverses mid-wave, ignores fast double-clicks before first rAF, and cancels video frames on unmount", () => {
    const raf = createRafQueue();
    const { container, unmount } = render(<HeroMedia />);
    const hero = getHeroStage(container);
    const video = container.querySelector("video") as HTMLVideoElement & {
      cancelVideoFrameCallback?: (handle: number) => void;
      requestVideoFrameCallback?: (callback: () => void) => number;
    };
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    markPosterReady(container);
    markVideoReady(video, { paused: false });
    vi.spyOn(hero, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 592, 330)
    );

    let latestVideoFrameHandler: (() => void) | null = null;
    const requestVideoFrameCallback = vi.fn((handler: () => void) => {
      latestVideoFrameHandler = handler;
      return 42;
    });
    const cancelVideoFrameCallback = vi.fn();
    video.requestVideoFrameCallback = requestVideoFrameCallback;
    video.cancelVideoFrameCallback = cancelVideoFrameCallback;

    // Touch pointers never trigger the hover trail.
    fireEvent.pointerEnter(hero, {
      clientX: 200,
      clientY: 140,
      pointerType: "touch",
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    // Fast double-click before any rAF runs must cancel the wave immediately without drawing or keeping video frames.
    canvasMock.resetMetrics();
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(canvas.dataset["asciiState"]).toBe("hidden");
    expect(raf.pendingCount()).toBe(0);
    expect(cancelVideoFrameCallback).toHaveBeenCalledWith(42);
    expect(canvasMock.getFrameDraws()).toBe(0);

    // Fast wave cancel while a mouse pointer entered before first rAF restores the hover lens instead of staying hidden.
    fireEvent.click(toggle);
    fireEvent.pointerEnter(hero, {
      clientX: 240,
      clientY: 150,
      pointerType: "mouse",
    });
    fireEvent.click(toggle);
    expect(canvas.dataset["asciiState"]).toBe("lens");
    expect(canvas.style.opacity).toBe("1");
    expect(canvas.style.visibility).toBe("visible");
    expect(canvasMock.getFrameDraws()).toBeGreaterThan(0);

    // Touch pointercancel must not clear active mouse hover.
    fireEvent.pointerCancel(hero, { pointerType: "touch" });
    act(() => {
      raf.flushUntilIdle(100, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("lens");
    expect(requestVideoFrameCallback).toHaveBeenCalledWith(
      expect.any(Function)
    );

    // Moving onto the controls wrapper stops stamping and lets the trail cool back to hidden.
    fireEvent.pointerMove(toggle.parentElement as HTMLDivElement, {
      clientX: 560,
      clientY: 310,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(200, 50);
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    // Interrupting an expanding wave mid-flight reverses cleanly back to hidden.
    fireEvent.click(toggle);
    act(() => {
      raf.flush(3000);
      raf.flush(3064);
    });
    expect(canvas.dataset["asciiState"]).toBe("lens");
    fireEvent.click(toggle);
    act(() => {
      raf.flushUntilIdle(3100, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    // Pinning sweeps to full frame, video frames keep redrawing it, and unmounting cancels the callback.
    fireEvent.click(toggle);
    act(() => {
      raf.flushUntilIdle(4000, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("full");
    expect(canvas.style.opacity).toBe("1");
    expect(canvas.style.visibility).toBe("visible");

    canvasMock.resetMetrics();
    requestVideoFrameCallback.mockClear();
    act(() => {
      latestVideoFrameHandler?.();
    });
    expect(canvasMock.sampledSources).toStrictEqual(["VIDEO"]);
    expect(canvasMock.getFrameDraws()).toBe(1);
    expect(requestVideoFrameCallback).toHaveBeenCalledOnce();

    cancelVideoFrameCallback.mockClear();
    unmount();
    expect(cancelVideoFrameCallback).toHaveBeenCalledWith(42);
  });

  it("stops rAF once stationary hover settles on a paused video, cools on blur/cancel, and pauses offscreen or when hidden", () => {
    const raf = createRafQueue();
    let intersectionCallback: IntersectionObserverCallback | null = null;
    class MockIntersectionObserver {
      disconnect = vi.fn();
      observe = vi.fn();
      constructor(handler: IntersectionObserverCallback) {
        intersectionCallback = handler;
      }
    }
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);

    let hidden = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);

    const { container } = render(<HeroMedia />);
    const hero = getHeroStage(container);
    const video = container.querySelector("video") as HTMLVideoElement;
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    markPosterReady(container);
    markVideoReady(video, { paused: true });
    vi.spyOn(hero, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 592, 330)
    );

    // Stationary hover over paused video settles and stops rAF instead of drawing forever.
    fireEvent.pointerEnter(hero, {
      clientX: 240,
      clientY: 150,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(16, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("lens");
    expect(raf.pendingCount()).toBe(0);
    const settledDraws = canvasMock.getFrameDraws();
    act(() => {
      raf.flush(2000);
    });
    expect(canvasMock.getFrameDraws()).toBe(settledDraws);

    // Moving from stationary hover or from the hero edge paints immediately on the first rAF (elapsed = 0).
    canvasMock.resetMetrics();
    fireEvent.pointerMove(hero, {
      clientX: 6,
      clientY: 150,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(2100, 32);
    });
    canvasMock.resetMetrics();
    fireEvent.pointerMove(hero, {
      clientX: 14,
      clientY: 150,
      pointerType: "mouse",
    });
    act(() => {
      raf.flush(2900);
    });
    expect(canvasMock.getFrameDraws()).toBe(1);

    // Fast exit before next rAF still paints the final buffered stroke segment before cooling to hidden.
    act(() => {
      raf.flushUntilIdle(2932, 32);
    });
    canvasMock.resetMetrics();
    fireEvent.pointerMove(hero, {
      clientX: 500,
      clientY: 150,
      pointerType: "mouse",
    });
    fireEvent.pointerLeave(hero, { pointerType: "mouse" });
    act(() => {
      raf.flush(6000);
    });
    expect(Math.max(...canvasMock.drawnGlyphXs)).toBeGreaterThan(480);
    act(() => {
      raf.flushUntilIdle(6032, 50);
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    // Re-entering on the same frame after a fast exit preserves the pen-up break (no phantom stroke across [220, 360]).
    fireEvent.pointerEnter(hero, {
      clientX: 50,
      clientY: 150,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(9000, 32);
    });
    canvasMock.resetMetrics();
    fireEvent.pointerMove(hero, {
      clientX: 80,
      clientY: 150,
      pointerType: "mouse",
    });
    fireEvent.pointerLeave(hero, { pointerType: "mouse" });
    fireEvent.pointerEnter(hero, {
      clientX: 540,
      clientY: 150,
      pointerType: "mouse",
    });
    act(() => {
      raf.flush(12_000);
    });
    expect(canvasMock.drawnGlyphXs.some((x) => x < 140)).toBeTruthy();
    expect(canvasMock.drawnGlyphXs.some((x) => x > 480)).toBeTruthy();
    expect(
      canvasMock.drawnGlyphXs.filter((x) => x > 220 && x < 360)
    ).toHaveLength(0);

    // Cooling after window blur finishes cleanly even across quantized dt = 0 and short 1ms frames.
    fireEvent(window, new Event("blur"));
    expect(raf.pendingCount()).toBe(1);
    act(() => {
      raf.flush(13_000);
      raf.flush(13_000);
      raf.flush(13_001);
      raf.flushUntilIdle(13_050, 50);
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    // Batch IntersectionObserver [true, false] uses the last entry and truly cancels rAF.
    fireEvent.pointerEnter(hero, {
      clientX: 240,
      clientY: 150,
      pointerType: "mouse",
    });
    expect(raf.pendingCount()).toBe(1);
    act(() => {
      intersectionCallback?.(
        [
          { isIntersecting: true } as IntersectionObserverEntry,
          { isIntersecting: false } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      );
    });
    expect(raf.pendingCount()).toBe(0);

    // Batch [false, true] resumes animation.
    act(() => {
      intersectionCallback?.(
        [
          { isIntersecting: false } as IntersectionObserverEntry,
          { isIntersecting: true } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      );
    });
    expect(raf.pendingCount()).toBe(1);

    // Background tab pauses rAF and returning resumes it.
    hidden = true;
    fireEvent(document, new Event("visibilitychange"));
    expect(raf.pendingCount()).toBe(0);
    hidden = false;
    fireEvent(document, new Event("visibilitychange"));
    expect(raf.pendingCount()).toBe(1);
  });

  it("redraws from the poster and cancels video frames when an active video errors mid-ASCII", () => {
    const raf = createRafQueue();
    const { container } = render(<HeroMedia />);
    const hero = getHeroStage(container);
    const video = container.querySelector("video") as HTMLVideoElement & {
      cancelVideoFrameCallback?: (handle: number) => void;
      requestVideoFrameCallback?: (callback: () => void) => number;
    };
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    markPosterReady(container);
    markVideoReady(video, { paused: false });
    vi.spyOn(hero, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 592, 330)
    );

    const requestVideoFrameCallback = vi.fn(() => 77);
    const cancelVideoFrameCallback = vi.fn();
    video.requestVideoFrameCallback = requestVideoFrameCallback;
    video.cancelVideoFrameCallback = cancelVideoFrameCallback;

    fireEvent.click(toggle);
    act(() => {
      raf.flushUntilIdle(16, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("full");
    expect(canvasMock.sampledSources).toContain("VIDEO");

    canvasMock.resetMetrics();
    cancelVideoFrameCallback.mockClear();
    fireEvent.error(video);
    expect(container.querySelector("video")).toBeNull();
    expect(cancelVideoFrameCallback).toHaveBeenCalledWith(77);
    expect(canvasMock.sampledSources).toStrictEqual(["IMG"]);
    expect(canvas.dataset["asciiState"]).toBe("full");
  });

  it("does not poll while video lacks future frames without rVFC, and starts tracking once video plays", () => {
    const raf = createRafQueue();
    const { container } = render(<HeroMedia />);
    const hero = getHeroStage(container);
    const video = container.querySelector("video") as HTMLVideoElement;
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    markPosterReady(container);
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 1,
    });
    Object.defineProperty(video, "videoWidth", {
      configurable: true,
      value: 0,
    });
    vi.spyOn(video, "paused", "get").mockReturnValue(false);
    vi.spyOn(hero, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 592, 330)
    );

    fireEvent.click(toggle);
    act(() => {
      raf.flushUntilIdle(16, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("full");
    expect(raf.pendingCount()).toBe(0);

    canvasMock.resetMetrics();
    act(() => {
      raf.flush(1000);
      raf.flush(1064);
    });
    expect(canvasMock.sampledSources).toHaveLength(0);
    expect(canvasMock.getFrameDraws()).toBe(0);

    // HAVE_CURRENT_DATA (readyState = 2) renders the current video frame once without 32ms polling.
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 2,
    });
    Object.defineProperty(video, "videoWidth", {
      configurable: true,
      value: 832,
    });
    fireEvent.loadedData(video);
    expect(canvasMock.sampledSources).toStrictEqual(["VIDEO"]);
    expect(canvasMock.getFrameDraws()).toBe(1);
    expect(raf.pendingCount()).toBe(0);

    // HAVE_FUTURE_DATA (readyState = 3) + playing starts continuous video tracking.
    canvasMock.resetMetrics();
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 3,
    });
    fireEvent.playing(video);
    expect(canvasMock.sampledSources).toStrictEqual(["VIDEO"]);
    expect(canvasMock.getFrameDraws()).toBe(1);
    expect(raf.pendingCount()).toBe(1);
  });

  it("keeps lens aligned across same-grid and offset resizes, preserves collapsing waves, and avoids phantom strokes", () => {
    const raf = createRafQueue();
    const { container } = render(<HeroMedia />);
    const hero = getHeroStage(container);
    const video = container.querySelector("video") as HTMLVideoElement;
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    markPosterReady(container);
    markVideoReady(video, { paused: true });

    let rectLeft = 0;
    let rectTop = 0;
    let rectWidth = 272;
    let rectHeight = 152;
    vi.spyOn(hero, "getBoundingClientRect").mockImplementation(() =>
      makeRect(rectLeft, rectTop, rectWidth, rectHeight)
    );
    vi.spyOn(document, "elementFromPoint").mockReturnValue(video);

    // Narrow resize within the same 44x14 grid (272 -> 344) must re-project the stationary lens at local x = 205.
    fireEvent.pointerEnter(hero, {
      clientX: 205,
      clientY: 76,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(16, 32);
    });
    canvasMock.resetMetrics();
    rectWidth = 344;
    rectHeight = 192;
    fireEvent(window, new Event("resize"));
    act(() => {
      raf.flush(1000);
    });
    expect(canvasMock.drawnGlyphXs.length).toBeGreaterThan(0);
    const meanAfterSameGridResize =
      canvasMock.drawnGlyphXs.reduce((sum, x) => sum + x, 0) /
      canvasMock.drawnGlyphXs.length;
    expect(Math.abs(meanAfterSameGridResize - 205)).toBeLessThan(15);

    // Resize followed by scroll before rAF (which measures early) must still resize and redraw the canvas.
    rectWidth = 272;
    rectHeight = 152;
    fireEvent(window, new Event("resize"));
    fireEvent(window, new Event("scroll"));
    act(() => {
      raf.flush(1050);
    });
    expect(canvas.width).toBe(272);

    // Resize shifting only container left by 120px (with 592x330 already rendered) recalculates local hover X around 120.
    rectLeft = 0;
    rectWidth = 592;
    rectHeight = 330;
    fireEvent(window, new Event("resize"));
    act(() => {
      raf.flush(1080);
    });
    expect(canvas.width).toBe(592);
    fireEvent.pointerMove(hero, {
      clientX: 240,
      clientY: 165,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(1100, 32);
    });
    rectLeft = 120;
    fireEvent(window, new Event("resize"));
    act(() => {
      raf.flushUntilIdle(2000, 32);
    });
    expect(canvasMock.lastFrameGlyphXs.length).toBeGreaterThan(0);
    const meanAfterOffsetResize =
      canvasMock.lastFrameGlyphXs.reduce((sum, x) => sum + x, 0) /
      canvasMock.lastFrameGlyphXs.length;
    expect(Math.abs(meanAfterOffsetResize - 120)).toBeLessThan(15);

    // No-op window resize with unchanged hero dimensions and DPR must not resample or redraw.
    canvasMock.resetMetrics();
    fireEvent(window, new Event("resize"));
    act(() => {
      raf.flush(6000);
    });
    expect(canvasMock.getFrameDraws()).toBe(0);
    expect(canvasMock.sampledSources).toHaveLength(0);

    // Fractional 0.5px scroll increments must accumulate instead of drifting behind the pointer.
    fireEvent.pointerMove(hero, {
      clientX: 240,
      clientY: 140,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(6100, 32);
    });
    rectTop = -0.5;
    fireEvent(hero.parentElement ?? window, new Event("scroll"));
    expect(raf.pendingCount()).toBe(0);
    rectTop = -1;
    fireEvent(hero.parentElement ?? window, new Event("scroll"));
    expect(raf.pendingCount()).toBe(1);
    for (let step = 3; step <= 120; step += 1) {
      rectTop = -step * 0.5;
      fireEvent(hero.parentElement ?? window, new Event("scroll"));
    }
    act(() => {
      raf.flushUntilIdle(9000, 32);
    });
    const meanYAfterFractionalScroll =
      canvasMock.lastFrameGlyphYs.reduce((sum, y) => sum + y, 0) /
      canvasMock.lastFrameGlyphYs.length;
    expect(Math.abs(meanYAfterFractionalScroll - 200)).toBeLessThan(15);

    // Moving cursor from x = 50 to x = 540 while ASCII is pinned, then cancelling via keyboard
    // must draw near 540 with no phantom stroke across the middle [200, 300].
    rectLeft = 0;
    rectTop = 0;
    fireEvent.pointerEnter(hero, {
      clientX: 50,
      clientY: 165,
      pointerType: "mouse",
    });
    act(() => {
      raf.flushUntilIdle(2100, 32);
    });
    fireEvent.click(toggle);
    fireEvent.pointerMove(hero, {
      clientX: 540,
      clientY: 165,
      pointerType: "mouse",
    });
    canvasMock.resetMetrics();
    fireEvent.click(toggle);
    act(() => {
      raf.flushUntilIdle(3000, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("lens");
    expect(canvasMock.drawnGlyphXs.some((x) => x > 480)).toBeTruthy();
    expect(
      canvasMock.drawnGlyphXs.filter((x) => x > 200 && x < 300)
    ).toHaveLength(0);

    // Resize across a grid column breakpoint mid-collapse keeps the wave visible and still draws glyphs on the next frame.
    fireEvent.click(toggle);
    act(() => {
      raf.flushUntilIdle(4000, 32);
    });
    expect(canvas.dataset["asciiState"]).toBe("full");
    fireEvent.click(toggle);
    act(() => {
      raf.flush(5000);
      raf.flush(5064);
    });
    expect(canvas.dataset["asciiState"]).toBe("lens");
    rectWidth = 456;
    fireEvent(window, new Event("resize"));
    act(() => {
      raf.flush(5096);
    });
    canvasMock.resetMetrics();
    act(() => {
      raf.flush(5128);
    });
    expect(canvas.dataset["asciiState"]).toBe("lens");
    expect(canvasMock.drawnGlyphXs.length).toBeGreaterThan(0);
  });

  it("keeps standalone controller hidden across scroll without a media source and resumes pinned mode once a source returns", () => {
    const raf = createRafQueue();
    const container = document.createElement("div");
    const canvas = document.createElement("canvas");
    const poster = document.createElement("img");
    const video = document.createElement("video");
    const controls = document.createElement("div");
    const toggle = document.createElement("button");
    controls.append(toggle);
    container.append(poster, video, canvas, controls);
    document.body.append(container);

    let rectTop = 0;
    vi.spyOn(container, "getBoundingClientRect").mockImplementation(() =>
      makeRect(0, rectTop, 592, 330)
    );
    vi.spyOn(document, "elementFromPoint").mockReturnValue(poster);
    Object.defineProperty(poster, "complete", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(poster, "naturalWidth", {
      configurable: true,
      value: 832,
    });
    markVideoReady(video, { paused: true });

    const controller = createAsciiMediaController({
      asciiToggleRef: { current: toggle },
      canvas,
      container,
      controlsRef: { current: controls },
      posterRef: { current: poster },
      videoRef: { current: video },
    });

    controller.update({
      fullBackground: "same",
      mode: "adaptive",
      pinned: false,
      reducedMotion: false,
      showVideo: false,
    });
    controller.onPointerEnter({
      clientX: 240,
      clientY: 150,
      pointerType: "mouse",
      target: poster,
    } as unknown as React.PointerEvent<HTMLDivElement>);
    expect(canvas.dataset["asciiState"]).toBe("lens");

    // Losing the only source clears hover so subsequent scroll never restarts rAF or sets lens.
    Object.defineProperty(poster, "naturalWidth", {
      configurable: true,
      value: 0,
    });
    fireEvent.error(poster);
    expect(canvas.dataset["asciiState"]).toBe("hidden");
    expect(raf.pendingCount()).toBe(0);

    rectTop = -40;
    fireEvent(window, new Event("scroll"));
    expect(raf.pendingCount()).toBe(0);
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    // Pinning without a source stays hidden, then automatically sweeps to full once video becomes available.
    controller.update({
      fullBackground: "same",
      mode: "adaptive",
      pinned: true,
      reducedMotion: false,
      showVideo: false,
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");
    expect(raf.pendingCount()).toBe(0);

    controller.update({
      fullBackground: "same",
      mode: "adaptive",
      pinned: true,
      reducedMotion: false,
      showVideo: true,
    });
    raf.flushUntilIdle(100, 32);
    expect(canvas.dataset["asciiState"]).toBe("full");

    // Losing the poster while pinned, reloading it in a hidden tab, then returning must resume full ASCII.
    let hidden = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    controller.update({
      fullBackground: "same",
      mode: "adaptive",
      pinned: true,
      reducedMotion: false,
      showVideo: false,
    });
    expect(canvas.dataset["asciiState"]).toBe("hidden");

    hidden = true;
    fireEvent(document, new Event("visibilitychange"));
    Object.defineProperty(poster, "naturalWidth", {
      configurable: true,
      value: 832,
    });
    fireEvent.load(poster);
    expect(raf.pendingCount()).toBe(0);

    hidden = false;
    fireEvent(document, new Event("visibilitychange"));
    expect(raf.pendingCount()).toBe(1);
    raf.flushUntilIdle(500, 32);
    expect(canvas.dataset["asciiState"]).toBe("full");

    // Losing the poster clears stale field heat so unpinning + reloading + hover paints only a local lens.
    Object.defineProperty(poster, "naturalWidth", {
      configurable: true,
      value: 0,
    });
    fireEvent.error(poster);
    controller.update({
      fullBackground: "same",
      mode: "adaptive",
      pinned: false,
      reducedMotion: false,
      showVideo: false,
    });
    Object.defineProperty(poster, "naturalWidth", {
      configurable: true,
      value: 832,
    });
    fireEvent.load(poster);

    canvasMock.resetMetrics();
    controller.onPointerEnter({
      clientX: 240,
      clientY: 150,
      pointerType: "mouse",
      target: poster,
    } as unknown as React.PointerEvent<HTMLDivElement>);
    expect(canvas.dataset["asciiState"]).toBe("lens");
    expect(canvasMock.lastFrameGlyphXs.length).toBeGreaterThan(0);
    expect(canvasMock.lastFrameGlyphXs.length).toBeLessThan(400);

    controller.dispose();
    container.remove();
  });
});
