import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, vi, it } from "vitest";

import { HeroMedia } from "./hero-media";

let reducedMotion = false;
let notifyMotionChange = () => {};
const removeEventListener = vi.fn();

describe(HeroMedia, () => {
  beforeEach(() => {
    reducedMotion = false;
    removeEventListener.mockClear();
    vi.spyOn(window, "matchMedia").mockImplementation(
      () =>
        ({
          addEventListener: (_event: string, listener: () => void) => {
            notifyMotionChange = listener;
          },
          matches: reducedMotion,
          removeEventListener,
        }) as unknown as MediaQueryList
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("server-renders a static poster without video or responsive srcset", () => {
    const html = renderToString(<HeroMedia />);
    const document = new DOMParser().parseFromString(html, "text/html");
    const poster = document.querySelector("img");
    expect(poster?.getAttribute("alt")).toBe("");
    expect(poster?.getAttribute("src")).toBeTruthy();
    expect(poster?.getAttribute("srcset")).toBeNull();
    expect(document.querySelector("video")).toBeNull();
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

  it("keeps the MP4 fallback available when WebM fails", () => {
    const { container } = render(<HeroMedia />);
    const sources = container.querySelectorAll("source");
    fireEvent.error(sources.item(0));
    expect(container.querySelector("video")).not.toBeNull();
    expect(container.querySelector("img")).not.toBeNull();

    fireEvent.error(sources.item(1));
    expect(container.querySelector("img")).not.toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("falls back to the poster when video playback fails", () => {
    const { container } = render(<HeroMedia />);
    fireEvent.error(container.querySelector("video") as HTMLVideoElement);
    expect(container.querySelector("img")).not.toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
