import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createDrawing,
  mockIntersectionObserver,
  mockMediaQueries,
} from "@/registry/default/ui/comet-progress.test-utils";

import Home from "./page";

const progress = (name: string) =>
  screen.getByRole("progressbar", { name }).getAttribute("aria-valuetext");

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
