import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createDrawing,
  mockIntersectionObserver,
  mockMediaQueries,
} from "@/registry/default/ui/comet-progress.test-utils";

import Home from "./page";
import { colorScheme } from "./theme-toggle";

const voomySrc = "https://voomy.tv/opengraph-image?locale=en";
const t3UsageSrc =
  "https://raw.githubusercontent.com/hu553in/t3-usage/main/assets/screenshots/popover.svg";
const asciiCardLightSrc =
  "https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/light_mode.svg";
const asciiCardDarkSrc =
  "https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/dark_mode.svg";

const stubImagePreload = () => {
  const instances: (EventTarget & { src: string })[] = [];

  vi.stubGlobal(
    "Image",
    class extends EventTarget {
      src = "";

      constructor() {
        super();
        instances.push(this);
      }
    }
  );

  return instances;
};

const progress = (name: string) =>
  screen.getByRole("progressbar", { name }).getAttribute("aria-valuetext");

const loadImage = async (image: HTMLElement) => {
  await act(async () => {
    fireEvent.load(image);
    await Promise.resolve();
  });
};

describe("inline latency previews", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("runs each comparison once at the stated durations and restarts on reopening", () => {
    const media = mockMediaQueries();
    mockIntersectionObserver();
    const { frame, frames } = createDrawing();
    render(<Home />);
    const short = screen.getByRole("button", { name: "800 ms to 150 ms" });
    fireEvent.click(short);
    expect(
      screen.getByRole("link", { name: "Comet progress" }).getAttribute("href")
    ).toBe("/registry#comet-progress");
    frame(0);
    frame(75);
    expect(progress("after")).toBe("50%");
    frame(150);
    expect(progress("after")).toBe("100%");
    expect(progress("before")).toBe("19%");
    frame(800);
    expect(progress("before")).toBe("100%");
    expect(frames.size).toBe(0);
    act(() => media.setReducedMotion(true));
    expect(screen.queryAllByRole("progressbar")).toHaveLength(0);
    act(() => media.setReducedMotion(false));
    frame(1300);
    expect(progress("before")).toBe("100%");

    fireEvent.click(
      screen.getByRole("button", { name: "15 seconds to 500 ms" })
    );
    frame(1500);
    frame(1750);
    expect(progress("after")).toBe("50%");
    frame(2000);
    expect(progress("after")).toBe("100%");
    expect(progress("before")).toBe("3%");
    act(() => media.setReducedMotion(true));
    expect(frames.size).toBe(0);
    act(() => media.setReducedMotion(false));
    frame(16_500);
    expect(progress("before")).toBe("100%");

    fireEvent.click(short);
    expect(progress("before")).toBe("0%");
  });
});

describe("inline image previews", () => {
  let completeSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    completeSpy = vi
      .spyOn(HTMLImageElement.prototype, "complete", "get")
      .mockReturnValue(false);
  });

  afterEach(() => {
    colorScheme.set("system");
    localStorage.clear();
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders voomy, T3Usage, and ASCII profile card previews and swaps themed sources on theme change", () => {
    act(() => {
      colorScheme.set("light");
    });
    render(<Home />);

    const voomyTrigger = screen.getByRole("button", { name: "voomy preview" });
    expect(voomyTrigger.textContent).toBe("preview");
    fireEvent.click(voomyTrigger);
    const voomyImage = screen.getByRole("img", {
      name: "voomy creator platform card",
    });
    expect(voomyImage.getAttribute("src")).toBe(voomySrc);
    expect(voomyImage.getAttribute("width")).toBe("1200");
    expect(voomyImage.getAttribute("height")).toBe("630");

    const t3UsageTrigger = screen.getByRole("button", {
      name: "T3Usage preview",
    });
    expect(t3UsageTrigger.textContent).toBe("preview");
    fireEvent.click(t3UsageTrigger);
    const t3UsageImage = screen.getByRole("img", {
      name: "T3Usage macOS menu bar popover",
    });
    expect(t3UsageImage.getAttribute("src")).toBe(t3UsageSrc);
    expect(t3UsageImage.getAttribute("width")).toBe("1158");
    expect(t3UsageImage.getAttribute("height")).toBe("786");

    const asciiTrigger = screen.getByRole("button", {
      name: "ASCII profile card preview",
    });
    expect(asciiTrigger.textContent).toBe("preview");
    fireEvent.click(asciiTrigger);
    const lightAsciiImage = screen.getByRole("img", {
      name: "ASCII profile card",
    });
    expect(lightAsciiImage.getAttribute("src")).toBe(asciiCardLightSrc);
    expect(lightAsciiImage.getAttribute("width")).toBe("1195");
    expect(lightAsciiImage.getAttribute("height")).toBe("672");

    act(() => {
      colorScheme.set("dark");
    });
    const darkAsciiImage = screen.getByRole("img", {
      name: "ASCII profile card",
    });
    expect(darkAsciiImage.getAttribute("src")).toBe(asciiCardDarkSrc);

    act(() => {
      colorScheme.set("light");
    });
    expect(
      screen
        .getByRole("img", { name: "ASCII profile card" })
        .getAttribute("src")
    ).toBe(asciiCardLightSrc);
  });

  it("shows an error fallback when loading fails and recovers on theme switch or reopen", () => {
    act(() => {
      colorScheme.set("light");
    });
    render(<Home />);

    fireEvent.click(
      screen.getByRole("button", { name: "ASCII profile card preview" })
    );
    fireEvent.error(screen.getByRole("img", { name: "ASCII profile card" }));
    expect(
      screen.queryByRole("img", { name: "ASCII profile card" })
    ).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(
      "Unable to load the preview."
    );

    act(() => {
      colorScheme.set("dark");
    });
    expect(screen.queryByRole("alert")).toBeNull();
    const darkAsciiImage = screen.getByRole("img", {
      name: "ASCII profile card",
    });
    expect(darkAsciiImage.getAttribute("src")).toBe(asciiCardDarkSrc);
    fireEvent.load(darkAsciiImage);
    expect(screen.queryByRole("alert")).toBeNull();

    act(() => {
      colorScheme.set("light");
    });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen
        .getByRole("img", { name: "ASCII profile card" })
        .getAttribute("src")
    ).toBe(asciiCardLightSrc);

    const t3UsageTrigger = screen.getByRole("button", {
      name: "T3Usage preview",
    });
    fireEvent.click(t3UsageTrigger);
    fireEvent.error(
      screen.getByRole("img", { name: "T3Usage macOS menu bar popover" })
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Unable to load the preview."
    );

    fireEvent.click(t3UsageTrigger);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(t3UsageTrigger);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen
        .getByRole("img", { name: "T3Usage macOS menu bar popover" })
        .getAttribute("src")
    ).toBe(t3UsageSrc);
  });

  it("shows a delayed loading status for slow images, skips fast or decoded images, and resets across errors and theme switches", async () => {
    vi.useFakeTimers();
    act(() => {
      colorScheme.set("light");
    });
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "voomy preview" }));
    const voomyImage = screen.getByRole("img", {
      name: "voomy creator platform card",
    });
    const voomyStatus = screen.getByRole("status");
    expect(voomyStatus.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(voomyStatus.textContent).toBe("");
    await loadImage(voomyImage);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(voomyStatus.textContent).toBe("");

    fireEvent.click(
      screen.getByRole("button", { name: "ASCII profile card preview" })
    );
    const asciiStatus = screen.getByRole("status");
    expect(asciiStatus.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(asciiStatus.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("status")).toBe(asciiStatus);
    expect(asciiStatus.textContent).toBe("Loading preview…");

    await loadImage(screen.getByRole("img", { name: "ASCII profile card" }));
    expect(asciiStatus.textContent).toBe("");

    act(() => {
      colorScheme.set("dark");
    });
    const darkStatus = screen.getByRole("status");
    expect(darkStatus.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByRole("status")).toBe(darkStatus);
    expect(darkStatus.textContent).toBe("Loading preview…");

    fireEvent.error(screen.getByRole("img", { name: "ASCII profile card" }));
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(
      "Unable to load the preview."
    );

    completeSpy.mockReturnValue(true);
    const naturalWidthSpy = vi
      .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
      .mockReturnValue(1158);
    fireEvent.click(screen.getByRole("button", { name: "T3Usage preview" }));
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("status").textContent).toBe("");

    naturalWidthSpy.mockReturnValue(0);
    fireEvent.click(screen.getByRole("button", { name: "voomy preview" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Unable to load the preview."
    );
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does not revert a loaded preview back to loading when the delay timer fires in the same batch", async () => {
    vi.useFakeTimers();
    act(() => {
      colorScheme.set("light");
    });
    render(<Home />);

    fireEvent.click(screen.getByRole("button", { name: "voomy preview" }));
    const image = screen.getByRole("img", {
      name: "voomy creator platform card",
    });
    const status = screen.getByRole("status");

    await act(async () => {
      fireEvent.load(image);
      await Promise.resolve();
      vi.advanceTimersByTime(250);
    });

    expect(status.textContent).toBe("");
    expect(status.dataset["previewStatus"]).toBeUndefined();
  });

  it("preloads image previews once on hover or focus, retries after failure, and follows theme", async () => {
    vi.resetModules();
    const instances = stubImagePreload();
    const [{ default: FreshHome }, { colorScheme: freshColorScheme }] =
      await Promise.all([import("./page"), import("./theme-toggle")]);

    try {
      act(() => {
        freshColorScheme.set("light");
      });
      render(<FreshHome />);
      expect(instances).toStrictEqual([]);

      const latencyTrigger = screen.getByRole("button", {
        name: "800 ms to 150 ms",
      });
      fireEvent.pointerEnter(latencyTrigger);
      fireEvent.focus(latencyTrigger);
      expect(instances).toStrictEqual([]);

      const t3UsageTrigger = screen.getByRole("button", {
        name: "T3Usage preview",
      });
      fireEvent.pointerEnter(t3UsageTrigger);
      expect(instances.map((entry) => entry.src)).toStrictEqual([t3UsageSrc]);

      fireEvent.focus(t3UsageTrigger);
      expect(instances).toHaveLength(1);

      instances[0]?.dispatchEvent(new Event("error"));
      fireEvent.focus(t3UsageTrigger);
      expect(instances.map((entry) => entry.src)).toStrictEqual([
        t3UsageSrc,
        t3UsageSrc,
      ]);

      fireEvent.pointerEnter(t3UsageTrigger);
      expect(instances).toHaveLength(2);

      const asciiTrigger = screen.getByRole("button", {
        name: "ASCII profile card preview",
      });
      fireEvent.pointerEnter(asciiTrigger);
      fireEvent.focus(asciiTrigger);
      expect(instances.map((entry) => entry.src)).toStrictEqual([
        t3UsageSrc,
        t3UsageSrc,
        asciiCardLightSrc,
      ]);

      act(() => {
        freshColorScheme.set("dark");
      });
      fireEvent.focus(asciiTrigger);
      expect(instances.map((entry) => entry.src)).toStrictEqual([
        t3UsageSrc,
        t3UsageSrc,
        asciiCardLightSrc,
        asciiCardDarkSrc,
      ]);
    } finally {
      freshColorScheme.set("system");
    }
  });
});
