import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as sounds from "@/lib/sounds";

import type { AsciiMediaVariantKey } from "./ascii-media-documentation";
import {
  asciiMediaDocumentation,
  formatAsciiMediaUsage,
} from "./ascii-media-documentation";
import { AsciiMediaPreview } from "./ascii-media-preview";

const getUsageCode = () => screen.getByTestId("usage-code").textContent;

const installBlock = (
  <pre data-testid="install-code">{asciiMediaDocumentation.installCommand}</pre>
);

const usageBlocks: Readonly<Record<AsciiMediaVariantKey, React.ReactNode>> = {
  "adaptive:dark": (
    <pre data-testid="usage-code">
      {formatAsciiMediaUsage("adaptive", "dark")}
    </pre>
  ),
  "adaptive:same": (
    <pre data-testid="usage-code">
      {formatAsciiMediaUsage("adaptive", "same")}
    </pre>
  ),
  "no-box:dark": (
    <pre data-testid="usage-code">
      {formatAsciiMediaUsage("no-box", "dark")}
    </pre>
  ),
  "no-box:same": (
    <pre data-testid="usage-code">
      {formatAsciiMediaUsage("no-box", "same")}
    </pre>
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

  it("defaults to install, preserves active tab on option changes, links source, and updates usage code live", () => {
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    const installTab = screen.getByRole("tab", { name: "install" });
    const useTab = screen.getByRole("tab", { name: "use" });
    const sourceLink = screen.getByRole("link", { name: "ASCII media source" });
    const modeGroup = screen.getByRole("radiogroup", { name: "mode" });
    const fullFrameGroup = screen.getByRole("radiogroup", {
      name: "full frame",
    });
    const adaptive = screen.getByRole("radio", { name: "adaptive" });
    const noBox = screen.getByRole("radio", { name: "no-box" });
    const matchMode = screen.getByRole("radio", { name: "match mode" });
    const dark = screen.getByRole("radio", { name: "dark" });

    expect(modeGroup.contains(adaptive)).toBeTruthy();
    expect(fullFrameGroup.contains(dark)).toBeTruthy();
    expect(installTab.getAttribute("aria-selected")).toBe("true");
    expect(useTab.getAttribute("aria-selected")).toBe("false");
    expect(sourceLink.getAttribute("href")).toBe(
      asciiMediaDocumentation.sourceHref
    );
    expect(adaptive.getAttribute("aria-checked")).toBe("true");
    expect(matchMode.getAttribute("aria-checked")).toBe("true");
    expect(adaptive.closest("label")?.dataset["cuelumeSelect"]).toBe("");
    expect(adaptive.dataset["cuelumeSelect"]).toBeUndefined();

    fireEvent.click(noBox);
    expect(installTab.getAttribute("aria-selected")).toBe("true");
    expect(noBox.getAttribute("aria-checked")).toBe("true");

    fireEvent.click(useTab);
    expect(useTab.getAttribute("aria-selected")).toBe("true");

    expect(getUsageCode()).toContain('mode="no-box"');
    expect(getUsageCode()).toContain('fullBackground="same"');

    fireEvent.click(dark);
    expect(dark.getAttribute("aria-checked")).toBe("true");
    expect(matchMode.getAttribute("aria-checked")).toBe("false");
    expect(getUsageCode()).toContain('mode="no-box"');
    expect(getUsageCode()).toContain('fullBackground="dark"');

    fireEvent.click(adaptive);
    expect(getUsageCode()).toContain('mode="adaptive"');
    expect(getUsageCode()).toContain('fullBackground="dark"');

    fireEvent.click(matchMode);
    expect(getUsageCode()).toContain('mode="adaptive"');
    expect(getUsageCode()).toContain('fullBackground="same"');
  });

  it("shows contextual hints when a setting change is hidden by current ASCII state", () => {
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    const status = screen.getByRole("status");
    const asciiToggle = screen.getByRole("button", { name: "ASCII mode" });
    const adaptive = screen.getByRole("radio", { name: "adaptive" });
    const noBox = screen.getByRole("radio", { name: "no-box" });
    const matchMode = screen.getByRole("radio", { name: "match mode" });
    const dark = screen.getByRole("radio", { name: "dark" });

    expect(status.textContent).toBe("");

    fireEvent.click(dark);
    expect(status.textContent).toBe("Press ASCII for the full frame.");

    fireEvent.click(asciiToggle);
    expect(asciiToggle.getAttribute("aria-pressed")).toBe("true");
    expect(status.textContent).toBe("");

    fireEvent.click(noBox);
    expect(status.textContent).toBe("Choose match mode to see changes.");

    fireEvent.click(matchMode);
    expect(status.textContent).toBe("");

    fireEvent.click(adaptive);
    expect(status.textContent).toBe("");
  });

  it("omits the ASCII hint when canvas is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    expect(screen.queryByRole("button", { name: "ASCII mode" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "dark" }));
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("plays select cues on arrow-key navigation across ASCII radios and code tabs", () => {
    const playSpy = vi.spyOn(sounds, "play").mockImplementation(() => {});
    render(
      <AsciiMediaPreview
        installBlock={installBlock}
        usageBlocks={usageBlocks}
      />
    );

    const adaptive = screen.getByRole("radio", { name: "adaptive" });
    adaptive.focus();
    fireEvent.keyDown(adaptive, { key: "ArrowRight" });
    expect(playSpy).toHaveBeenCalledWith("select", {
      direction: "forward",
      input: "keyboard",
    });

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
