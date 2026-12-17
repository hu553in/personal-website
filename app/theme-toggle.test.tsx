import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeToggle } from "./theme-toggle";

const matchMedia = window.matchMedia.bind(window);
const dark = matchMedia("(prefers-color-scheme: dark)");
const setMedia = (systemTheme: "light" | "dark", reducedMotion = true) => {
  vi.spyOn(dark, "matches", "get").mockReturnValue(systemTheme === "dark");
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    query.includes("color-scheme")
      ? dark
      : matchMedia(reducedMotion ? "all" : "not all")
  );
  dark.dispatchEvent(new Event("change"));
};

const pressD = (target: Document | Element, init: KeyboardEventInit = {}) => {
  fireEvent.keyDown(target, { code: "KeyD", key: "d", ...init });
  fireEvent.keyUp(target, { code: "KeyD", key: "d", ...init });
};

const deferTransitions = () => {
  const updates: (() => void)[] = [];
  const finishResolvers: (() => void)[] = [];
  Object.defineProperty(document, "startViewTransition", {
    configurable: true,
    value: (update: () => void) => {
      const finished = Promise.withResolvers<undefined>();
      updates.push(update);
      finishResolvers.push(() => finished.resolve(undefined));
      return {
        finished: finished.promise,
        ready: Promise.resolve(),
      };
    },
  });
  return {
    finishAll: async () => {
      await act(async () => {
        for (const finish of finishResolvers.splice(0)) {
          finish();
        }
        await Promise.resolve();
      });
    },
    updates,
  };
};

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

describe("theme toggle", () => {
  beforeEach(() => {
    setMedia("light");
    localStorage.clear();
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: undefined,
    });
  });

  afterEach(() => {
    cleanup();
    delete document.documentElement.dataset["themeTransition"];
    vi.restoreAllMocks();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it.each([
    ["system", "dark", "light"],
    ["system", "light", "dark"],
    ["dark", "light", "system"],
    ["light", "dark", "system"],
    ["light", "light", "dark"],
    ["dark", "dark", "light"],
  ] as const)(
    "switches from %s on a %s OS to %s",
    (saved, system, expected) => {
      setMedia(system);
      localStorage.setItem("theme", saved);
      render(<ThemeToggle />);
      fireEvent.click(screen.getByRole("button", { name: "toggle theme" }));
      expect(localStorage.getItem("theme")).toBe(expected);
    }
  );

  it("uses physical D on a non-Latin keyboard even with motion reduced", () => {
    const { updates } = deferTransitions();
    render(<ThemeToggle />);
    pressD(document.body, { key: "в" });
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(updates).toHaveLength(0);
  });

  it.each([
    [2, "system"],
    [3, "dark"],
  ] as const)(
    "only applies the latest theme across %i overlapping clicks and shortcuts",
    async (presses, expected) => {
      setMedia("light", false);
      localStorage.setItem("theme", "light");
      const { finishAll, updates } = deferTransitions();
      render(<ThemeToggle />);
      const button = screen.getByRole("button", { name: "toggle theme" });
      fireEvent.click(button);
      pressD(document.body);
      if (presses === 3) {
        fireEvent.click(button);
      }
      expect(updates).toHaveLength(presses);
      for (const update of updates.slice(0, -1)) {
        act(update);
        expect(localStorage.getItem("theme")).toBe("light");
      }
      act(() => updates.at(-1)?.());
      expect(localStorage.getItem("theme")).toBe(expected);
      await finishAll();
      expect("themeTransition" in document.documentElement.dataset).toBeFalsy();
    }
  );

  it("resolves a pending system choice against the current OS on another press", async () => {
    setMedia("light", false);
    localStorage.setItem("theme", "dark");
    const { finishAll, updates } = deferTransitions();
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "toggle theme" });
    fireEvent.click(button);
    act(() => setMedia("dark", false));
    fireEvent.click(button);
    act(() => updates.at(-1)?.());
    expect(localStorage.getItem("theme")).toBe("light");
    await finishAll();
    expect("themeTransition" in document.documentElement.dataset).toBeFalsy();
  });

  it("does not intercept typing in editable controls", () => {
    const { getByLabelText } = render(
      <>
        <ThemeToggle />
        <input aria-label="Title" />
        <textarea aria-label="Description" />
        <select aria-label="Category" />
        <div aria-label="Comment" contentEditable />
      </>
    );

    for (const name of ["Title", "Description", "Category", "Comment"]) {
      pressD(getByLabelText(name));
    }

    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("ignores modified, repeated, composing, prevented, and unrelated events", () => {
    render(<ThemeToggle />);

    pressD(document.body, { altKey: true });
    pressD(document.body, { ctrlKey: true });
    pressD(document.body, { metaKey: true });
    pressD(document.body, { key: "D", shiftKey: true });
    pressD(document.body, { repeat: true });
    pressD(document.body, { isComposing: true });
    fireEvent.keyDown(document.body, { code: "KeyF", key: "f" });
    fireEvent.keyUp(document.body, { code: "KeyF", key: "f" });

    const preventedEvent = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      code: "KeyD",
      key: "d",
    });
    preventedEvent.preventDefault();
    document.body.dispatchEvent(preventedEvent);

    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("preloads /theme-toggle.gif once when View Transitions and motion are supported, and retries after failure", async () => {
    vi.resetModules();
    const instances = stubImagePreload();
    setMedia("light", false);
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: vi.fn(),
    });

    const { ThemeToggle: FreshThemeToggle } = await import("./theme-toggle");
    render(<FreshThemeToggle />);

    expect(instances).toStrictEqual([]);

    const button = screen.getByRole("button", { name: "toggle theme" });
    fireEvent.pointerEnter(button);
    expect(instances.map((entry) => entry.src)).toStrictEqual([
      "/theme-toggle.gif",
    ]);

    fireEvent.focus(button);
    expect(instances).toHaveLength(1);

    instances[0]?.dispatchEvent(new Event("error"));
    fireEvent.focus(button);
    expect(instances.map((entry) => entry.src)).toStrictEqual([
      "/theme-toggle.gif",
      "/theme-toggle.gif",
    ]);

    fireEvent.pointerEnter(button);
    fireEvent.focus(button);
    expect(instances).toHaveLength(2);
  });

  it("skips preloading /theme-toggle.gif when View Transitions are unsupported or reduced motion is preferred", async () => {
    vi.resetModules();
    const instances = stubImagePreload();
    setMedia("light", false);
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: undefined,
    });

    const { ThemeToggle: WithoutTransitions } = await import("./theme-toggle");
    const { unmount } = render(<WithoutTransitions />);

    const withoutButton = screen.getByRole("button", { name: "toggle theme" });
    fireEvent.pointerEnter(withoutButton);
    fireEvent.focus(withoutButton);
    expect(instances).toStrictEqual([]);
    unmount();

    vi.resetModules();
    setMedia("light");
    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: vi.fn(),
    });

    const { ThemeToggle: ReducedMotion } = await import("./theme-toggle");
    render(<ReducedMotion />);

    const reducedButton = screen.getByRole("button", { name: "toggle theme" });
    fireEvent.pointerEnter(reducedButton);
    fireEvent.focus(reducedButton);

    expect(instances).toStrictEqual([]);
  });

  it("marks the document during active View Transitions and clears the marker only after the latest finishes", async () => {
    setMedia("light", false);
    const firstFinished = Promise.withResolvers<null>();
    const secondFinished = Promise.withResolvers<null>();
    const finishedQueue = [firstFinished.promise, secondFinished.promise];

    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: (update: () => void) => {
        update();
        return {
          finished: finishedQueue.shift() ?? Promise.resolve(null),
          ready: Promise.resolve(),
        };
      },
    });

    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "toggle theme" });

    fireEvent.click(button);
    expect("themeTransition" in document.documentElement.dataset).toBeTruthy();

    fireEvent.click(button);
    expect("themeTransition" in document.documentElement.dataset).toBeTruthy();

    await act(async () => {
      firstFinished.resolve(null);
      await firstFinished.promise;
    });
    expect("themeTransition" in document.documentElement.dataset).toBeTruthy();

    await act(async () => {
      secondFinished.resolve(null);
      await secondFinished.promise;
    });
    expect("themeTransition" in document.documentElement.dataset).toBeFalsy();
  });
});
