import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AsciiMedia } from "./ascii-media";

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

const installCanvasMock = () => {
  let frameDraws = 0;
  const fillRectCalls: string[] = [];
  const sampledSources: string[] = [];
  let currentStyle = "";

  const mockContext = {
    clearRect: vi.fn(),
    drawImage: vi.fn((source: Element) => {
      sampledSources.push(source.tagName);
    }),
    fillRect: vi.fn(() => {
      fillRectCalls.push(currentStyle);
    }),
    get fillStyle() {
      return currentStyle;
    },
    set fillStyle(value: string) {
      currentStyle = value;
    },
    fillText: vi.fn(),
    font: "",
    getImageData: vi.fn(
      (_x: number, _y: number, width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4).fill(220),
      })
    ),
    globalAlpha: 1,
    setTransform: vi.fn(() => {
      frameDraws += 1;
    }),
    textAlign: "start",
    textBaseline: "alphabetic",
  };

  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    mockContext as unknown as CanvasRenderingContext2D
  );

  return {
    fillRectCalls,
    getFrameDraws: () => frameDraws,
    mockContext,
    resetMetrics: () => {
      frameDraws = 0;
      fillRectCalls.length = 0;
      sampledSources.length = 0;
    },
    sampledSources,
  };
};

const markPosterReady = (container: HTMLElement) => {
  const poster = container.querySelector("img") as HTMLImageElement;
  Object.defineProperty(poster, "complete", {
    configurable: true,
    value: true,
  });
  Object.defineProperty(poster, "naturalWidth", {
    configurable: true,
    value: 800,
  });
  return poster;
};

describe(AsciiMedia, () => {
  let canvasMock: ReturnType<typeof installCanvasMock>;

  beforeEach(() => {
    canvasMock = installCanvasMock();
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      false
    );
    vi.spyOn(window, "matchMedia").mockReturnValue({
      addEventListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList);
  });

  afterEach(() => {
    cleanup();
    delete document.documentElement.dataset["theme"];
    vi.restoreAllMocks();
  });

  it("renders image-only mode without video or playback button and notifies onPinnedChange", () => {
    const onPinnedChange = vi.fn();
    const { container } = render(
      <AsciiMedia
        alt="Sample artwork"
        height={400}
        onPinnedChange={onPinnedChange}
        src="/sample.webp"
        width={600}
      />
    );

    const img = container.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("alt")).toBe("Sample artwork");
    expect(img.getAttribute("src")).toBe("/sample.webp");
    expect(container.querySelector("video")).toBeNull();
    expect(screen.queryByRole("button", { name: /animation/u })).toBeNull();

    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(onPinnedChange).toHaveBeenCalledWith(true);
  });

  it("supports defaultPinned, single-string video, onSeeked redraws, and live mode switching without restarting video", () => {
    const { container, rerender } = render(
      <AsciiMedia
        alt="Clip"
        defaultPinned
        fullBackground="same"
        height={300}
        mode="adaptive"
        src="/poster.webp"
        video="/clip.mp4"
        width={600}
      />
    );

    const root = container.firstElementChild as HTMLDivElement;
    const video = container.querySelector("video") as HTMLVideoElement;
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    const source = container.querySelector("source") as HTMLSourceElement;

    expect(source.getAttribute("src")).toBe("/clip.mp4");
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 600, 300)
    );
    markPosterReady(container);
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 4,
    });
    Object.defineProperty(video, "videoWidth", {
      configurable: true,
      value: 600,
    });
    vi.spyOn(video, "paused", "get").mockReturnValue(true);

    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    expect(canvas.dataset["asciiState"]).toBe("full");
    expect(canvasMock.fillRectCalls.length).toBeGreaterThan(1);

    canvasMock.resetMetrics();
    rerender(
      <AsciiMedia
        alt="Clip"
        defaultPinned
        fullBackground="same"
        height={300}
        mode="no-box"
        src="/poster.webp"
        video="/clip.mp4"
        width={600}
      />
    );
    expect(container.querySelector("video")).toBe(video);
    expect(canvasMock.getFrameDraws()).toBe(1);
    expect(canvasMock.fillRectCalls).toHaveLength(0);

    canvasMock.resetMetrics();
    rerender(
      <AsciiMedia
        alt="Clip"
        defaultPinned
        fullBackground="dark"
        height={300}
        mode="no-box"
        src="/poster.webp"
        video="/clip.mp4"
        width={600}
      />
    );
    expect(canvasMock.getFrameDraws()).toBe(1);
    expect(canvasMock.fillRectCalls).toHaveLength(1);

    canvasMock.resetMetrics();
    video.currentTime = 1.5;
    fireEvent.seeked(video);
    expect(canvasMock.sampledSources).toStrictEqual(["VIDEO"]);
    expect(canvasMock.getFrameDraws()).toBe(1);
  });

  it("resets playback controls on ended for non-looping videos and replays when clicked", async () => {
    const { container } = render(
      <AsciiMedia
        alt="One-shot clip"
        height={300}
        loop={false}
        src="/poster.webp"
        video="/clip.mp4"
        width={600}
      />
    );

    const video = container.querySelector("video") as HTMLVideoElement;
    let ended = false;
    vi.spyOn(video, "paused", "get").mockReturnValue(false);
    vi.spyOn(video, "ended", "get").mockImplementation(() => ended);
    const play = vi.spyOn(video, "play").mockImplementation(() => {
      ended = false;
      fireEvent.play(video);
      return Promise.resolve();
    });

    fireEvent.play(video);
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();

    ended = true;
    fireEvent.ended(video);
    expect(screen.getByRole("button", { name: "play animation" })).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "play animation" }));
      await Promise.resolve();
    });
    expect(play).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "pause animation" })
    ).toBeTruthy();
  });

  it("notifies onPinnedChange(false) when media fails while ASCII is pinned", () => {
    const onPinnedChange = vi.fn();
    const { container } = render(
      <AsciiMedia
        alt="Broken artwork"
        defaultPinned
        height={300}
        onPinnedChange={onPinnedChange}
        src="/missing.webp"
        width={600}
      />
    );

    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
  });

  it("keeps defaultPinned across hydration when the poster failed early but video is available", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true
    );
    const onPinnedChange = vi.fn();
    const element = (
      <AsciiMedia
        alt="Broken poster with video"
        defaultPinned
        height={300}
        onPinnedChange={onPinnedChange}
        src="/missing.webp"
        video="/clip.mp4"
        width={600}
      />
    );
    const host = document.createElement("div");
    host.innerHTML = renderToString(element);
    document.body.append(host);

    let root: ReturnType<typeof hydrateRoot> | null = null;
    try {
      act(() => {
        root = hydrateRoot(host, element);
      });
      expect(onPinnedChange).not.toHaveBeenCalled();
      expect(
        screen
          .getByRole("button", { name: "ASCII mode" })
          .getAttribute("aria-pressed")
      ).toBe("true");
    } finally {
      act(() => {
        root?.unmount();
      });
      host.remove();
    }
  });

  it("resets video error state cleanly and keeps pinned state synced when media sources change", () => {
    const onPinnedChange = vi.fn();
    const { container, rerender } = render(
      <AsciiMedia
        alt="First clip"
        height={300}
        onPinnedChange={onPinnedChange}
        src="/first.webp"
        video="/first.mp4"
        width={600}
      />
    );

    const firstSource = container.querySelector("source") as HTMLSourceElement;
    fireEvent.error(firstSource);
    expect(container.querySelector("video")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "ASCII mode" }));
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(true);

    rerender(
      <AsciiMedia
        alt="Second clip"
        height={300}
        onPinnedChange={onPinnedChange}
        src="/second.webp"
        video="/second.mp4"
        width={600}
      />
    );
    const nextVideo = container.querySelector("video");
    expect(nextVideo).not.toBeNull();
    expect(container.querySelector("source")?.getAttribute("src")).toBe(
      "/second.mp4"
    );
    const nextToggle = screen.getByRole("button", { name: "ASCII mode" });
    expect(nextToggle.getAttribute("aria-pressed")).toBe("true");

    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true
    );
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      0
    );
    const onNextPinnedChange = vi.fn();
    rerender(
      <AsciiMedia
        alt="Broken third clip"
        height={300}
        onPinnedChange={onNextPinnedChange}
        src="/third-broken.webp"
        width={600}
      />
    );
    expect(onPinnedChange).toHaveBeenCalledOnce();
    expect(onNextPinnedChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("notifies onPinnedChange(false) when defaultPinned is true but 2D canvas support is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const onPinnedChange = vi.fn();

    render(
      <AsciiMedia
        alt="Unsupported canvas"
        defaultPinned
        height={300}
        onPinnedChange={onPinnedChange}
        src="/sample.webp"
        width={600}
      />,
      { reactStrictMode: true }
    );

    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("redraws when CSS background custom property changes via ancestor theme mutation", async () => {
    let computedColor = "rgb(6, 6, 8)";
    vi.spyOn(window, "getComputedStyle").mockImplementation(
      () =>
        ({
          color: computedColor,
          fontFamily: '"JetBrains Mono", monospace',
        }) as CSSStyleDeclaration
    );

    const { container } = render(
      <AsciiMedia
        alt="Themed art"
        defaultPinned
        fullBackground="dark"
        height={300}
        mode="no-box"
        src="/art.webp"
        width={600}
      />
    );
    const root = container.firstElementChild as HTMLDivElement;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 600, 300)
    );
    markPosterReady(container);
    fireEvent.load(container.querySelector("img") as HTMLImageElement);
    await Promise.resolve();

    canvasMock.resetMetrics();
    computedColor = "rgb(20, 20, 26)";
    document.documentElement.dataset["theme"] = "dark";
    await waitFor(() => {
      expect(canvasMock.getFrameDraws()).toBe(1);
    });
    expect(canvasMock.fillRectCalls).toStrictEqual(["rgb(20, 20, 26)"]);
  });

  it("samples the ready poster before an autoPlay={false} video plays, then switches to video frames once played", () => {
    const { container } = render(
      <AsciiMedia
        alt="Paused demo"
        autoPlay={false}
        defaultPinned
        height={300}
        src="/demo.webp"
        video="/demo.mp4"
        width={600}
      />
    );
    const root = container.firstElementChild as HTMLDivElement;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 600, 300)
    );
    const poster = markPosterReady(container);
    const video = container.querySelector("video") as HTMLVideoElement;
    Object.defineProperty(video, "readyState", {
      configurable: true,
      value: 4,
    });
    Object.defineProperty(video, "videoWidth", {
      configurable: true,
      value: 600,
    });
    Object.defineProperty(video, "paused", { configurable: true, value: true });
    Object.defineProperty(video, "currentTime", {
      configurable: true,
      value: 0,
    });
    Object.defineProperty(video, "played", {
      configurable: true,
      value: { length: 0 },
    });

    canvasMock.resetMetrics();
    fireEvent.load(poster);
    expect(canvasMock.sampledSources.at(-1)).toBe("IMG");

    Object.defineProperty(video, "played", {
      configurable: true,
      value: { length: 1 },
    });
    canvasMock.resetMetrics();
    fireEvent.seeked(video);
    expect(canvasMock.sampledSources.at(-1)).toBe("VIDEO");
  });

  it("supports controlled pinned state and notifies onPinnedChange without overriding external control", () => {
    const onPinnedChange = vi.fn();
    const { container, rerender } = render(
      <AsciiMedia
        alt="Controlled art"
        height={300}
        onPinnedChange={onPinnedChange}
        pinned
        src="/controlled.webp"
        width={600}
      />
    );
    const root = container.firstElementChild as HTMLDivElement;
    const canvas = container.querySelector("canvas") as HTMLCanvasElement;
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue(
      makeRect(0, 0, 600, 300)
    );
    markPosterReady(container);
    fireEvent.load(container.querySelector("img") as HTMLImageElement);

    const toggle = screen.getByRole("button", { name: "ASCII mode" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(canvas.dataset["asciiState"]).toBe("full");
    expect(onPinnedChange).not.toHaveBeenCalled();

    fireEvent.click(toggle);
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");

    onPinnedChange.mockClear();
    rerender(
      <AsciiMedia
        alt="Controlled art"
        height={300}
        onPinnedChange={onPinnedChange}
        pinned={false}
        src="/controlled.webp"
        width={600}
      />
    );
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(onPinnedChange).not.toHaveBeenCalled();

    fireEvent.click(toggle);
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(true);

    onPinnedChange.mockClear();
    rerender(
      <AsciiMedia
        alt="Controlled art"
        fullBackground="same"
        height={300}
        mode="adaptive"
        onPinnedChange={onPinnedChange}
        pinned
        src="/controlled.webp"
        width={600}
      />
    );
    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(false);

    rerender(
      <AsciiMedia
        alt="Controlled art"
        fullBackground="dark"
        height={300}
        mode="no-box"
        onPinnedChange={onPinnedChange}
        pinned
        src="/controlled.webp"
        width={600}
      />
    );
    expect(onPinnedChange).toHaveBeenCalledExactlyOnceWith(false);
  });
});
