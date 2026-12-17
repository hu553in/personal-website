import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as sounds from "@/lib/sounds";

import type { AsciiMediaPresetKey } from "./ascii-media-documentation";
import {
  asciiMediaDocumentation,
  formatAsciiMediaUsage,
} from "./ascii-media-documentation";
import { AsciiMediaPreview } from "./ascii-media-preview";

const getUsageCode = () => screen.getByTestId("usage-code").textContent;

const installBlock = (
  <pre data-testid="install-code">{asciiMediaDocumentation.installCommand}</pre>
);

const usageBlocks: Readonly<Record<AsciiMediaPresetKey, React.ReactNode>> = {
  adaptive: (
    <pre data-testid="usage-code">{formatAsciiMediaUsage("adaptive")}</pre>
  ),
  dark: <pre data-testid="usage-code">{formatAsciiMediaUsage("dark")}</pre>,
  "no-box": (
    <pre data-testid="usage-code">{formatAsciiMediaUsage("no-box")}</pre>
  ),
};

const createMockCanvasContext = () =>
  ({
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: "",
    fillText: vi.fn(),
    font: "",
    getImageData: vi.fn(
      (_x: number, _y: number, width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      })
    ),
    globalAlpha: 1,
    setTransform: vi.fn(),
    textAlign: "start",
    textBaseline: "alphabetic",
  }) as unknown as CanvasRenderingContext2D;

describe(AsciiMediaPreview, () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      createMockCanvasContext()
    );
    vi.spyOn(window, "matchMedia").mockReturnValue({
      addEventListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("starts pinned on adaptive, updates usage code across the three presets, and preserves active tab", () => {
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    const installTab = screen.getByRole("tab", { name: "install" });
    const useTab = screen.getByRole("tab", { name: "use" });
    const sourceLink = screen.getByRole("link", { name: "ASCII media source" });
    const asciiToggle = screen.getByRole("button", { name: "ASCII mode" });
    const presetGroup = screen.getByRole("group", {
      name: "ASCII preview presets",
    });
    const adaptive = screen.getByRole("button", { name: "adaptive" });
    const noBox = screen.getByRole("button", { name: "no-box" });
    const dark = screen.getByRole("button", { name: "dark" });

    expect(presetGroup.contains(adaptive)).toBeTruthy();
    expect(presetGroup.contains(noBox)).toBeTruthy();
    expect(presetGroup.contains(dark)).toBeTruthy();
    expect(installTab.getAttribute("aria-selected")).toBe("true");
    expect(useTab.getAttribute("aria-selected")).toBe("false");
    expect(sourceLink.getAttribute("href")).toBe(
      asciiMediaDocumentation.sourceHref
    );
    expect(asciiToggle.getAttribute("aria-pressed")).toBe("true");
    expect(adaptive.getAttribute("aria-pressed")).toBe("true");
    expect(noBox.getAttribute("aria-pressed")).toBe("false");
    expect(dark.getAttribute("aria-pressed")).toBe("false");
    expect(adaptive.dataset["cuelumeSelect"]).toBe("");
    expect(screen.queryByRole("status")).toBeNull();

    fireEvent.click(noBox);
    expect(installTab.getAttribute("aria-selected")).toBe("true");
    expect(noBox.getAttribute("aria-pressed")).toBe("true");
    expect(adaptive.getAttribute("aria-pressed")).toBe("false");
    expect(asciiToggle.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(useTab);
    expect(useTab.getAttribute("aria-selected")).toBe("true");
    expect(getUsageCode()).toContain('mode="no-box"');
    expect(getUsageCode()).toContain('fullBackground="same"');
    expect(getUsageCode()).toMatch(/^\s*defaultPinned\s*$/mu);

    fireEvent.click(dark);
    expect(dark.getAttribute("aria-pressed")).toBe("true");
    expect(noBox.getAttribute("aria-pressed")).toBe("false");
    expect(getUsageCode()).toContain('mode="no-box"');
    expect(getUsageCode()).toContain('fullBackground="dark"');

    fireEvent.click(adaptive);
    expect(adaptive.getAttribute("aria-pressed")).toBe("true");
    expect(getUsageCode()).toContain('mode="adaptive"');
    expect(getUsageCode()).toContain('fullBackground="same"');
  });

  it("syncs preset deselection and in-frame ASCII toggle without losing the active preset", () => {
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    const asciiToggle = screen.getByRole("button", { name: "ASCII mode" });
    const adaptive = screen.getByRole("button", { name: "adaptive" });
    const dark = screen.getByRole("button", { name: "dark" });

    fireEvent.click(screen.getByRole("tab", { name: "use" }));
    fireEvent.click(dark);
    expect(dark.getAttribute("aria-pressed")).toBe("true");

    // Clicking the active preset deselects it and unpins full-frame ASCII.
    fireEvent.click(dark);
    expect(asciiToggle.getAttribute("aria-pressed")).toBe("false");
    expect(dark.getAttribute("aria-pressed")).toBe("false");
    expect(adaptive.getAttribute("aria-pressed")).toBe("false");
    expect(getUsageCode()).toContain('fullBackground="dark"');

    // Re-pinning via the in-frame ASCII toggle restores the remembered preset.
    fireEvent.click(asciiToggle);
    expect(asciiToggle.getAttribute("aria-pressed")).toBe("true");
    expect(dark.getAttribute("aria-pressed")).toBe("true");

    // Unpinning via the in-frame ASCII toggle clears preset selection; any preset click re-pins.
    fireEvent.click(asciiToggle);
    expect(dark.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(dark);
    expect(asciiToggle.getAttribute("aria-pressed")).toBe("true");
    expect(dark.getAttribute("aria-pressed")).toBe("true");
  });

  it("handles unavailable canvas gracefully while still updating usage code", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
    const adaptive = screen.getByRole("button", { name: "adaptive" });
    const dark = screen.getByRole("button", { name: "dark" });
    expect(adaptive.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByRole("tab", { name: "use" }));
    fireEvent.click(dark);
    expect(dark.getAttribute("aria-pressed")).toBe("false");
    expect(getUsageCode()).toContain('fullBackground="dark"');
  });

  it("supports roving focus across presets and plays select cues on arrow-key code tab navigation", () => {
    const playSpy = vi.spyOn(sounds, "play").mockImplementation(() => {});
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    const adaptive = screen.getByRole("button", { name: "adaptive" });
    const noBox = screen.getByRole("button", { name: "no-box" });
    adaptive.focus();
    fireEvent.keyDown(adaptive, { key: "ArrowRight" });
    expect(document.activeElement).toBe(noBox);
    expect(adaptive.getAttribute("aria-pressed")).toBe("true");
    expect(noBox.getAttribute("aria-pressed")).toBe("false");

    playSpy.mockClear();
    const installTab = screen.getByRole("tab", { name: "install" });
    installTab.focus();
    fireEvent.keyDown(installTab, { key: "ArrowRight" });
    expect(playSpy).toHaveBeenCalledWith("select", {
      direction: "forward",
      input: "keyboard",
    });

    playSpy.mockClear();
    const useTab = screen.getByRole("tab", { name: "use" });
    fireEvent.keyDown(useTab, { key: "ArrowLeft" });
    expect(playSpy).toHaveBeenCalledWith("select", {
      direction: "back",
      input: "keyboard",
    });
  });
});
