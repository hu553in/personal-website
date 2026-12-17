import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TagCloudGroup } from "@/lib/tag-cloud-layout";

import { TagCloud } from "./tag-cloud";

const sampleGroups: readonly TagCloudGroup[] = [
  {
    items: [
      { name: "Go", weight: 4 },
      { name: "Python", weight: 3 },
      { name: "PostgreSQL", weight: 3 },
    ],
    label: "backend",
  },
  {
    items: [
      { name: "TypeScript", weight: 4 },
      { name: "React", weight: 3 },
      { name: "Next.js", weight: 2 },
    ],
    label: "frontend",
  },
  {
    items: [
      { name: "Kafka", weight: 3 },
      { name: "RabbitMQ", weight: 2 },
      { name: "Kubernetes", weight: 3 },
    ],
    label: "messaging",
  },
];

let reducedMotion = false;
let notifyMotionChange = () => {};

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

describe(TagCloud, () => {
  beforeEach(() => {
    reducedMotion = false;
    vi.spyOn(window, "matchMedia").mockImplementation(
      () =>
        ({
          addEventListener: (_event: string, listener: () => void) => {
            notifyMotionChange = listener;
          },
          matches: reducedMotion,
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("filters via words or filter buttons, notifies onValueChange, and previews all over a pinned category", () => {
    const onValueChange = vi.fn();
    render(<TagCloud groups={sampleGroups} onValueChange={onValueChange} />);

    const go = screen.getByRole("button", { name: "Go, backend" });
    const react = screen.getByRole("button", { name: "React, frontend" });
    const allFilter = screen.getByRole("button", { name: "all" });
    const backendFilter = screen.getByRole("button", { name: "backend" });
    const frontendFilter = screen.getByRole("button", { name: "frontend" });

    expect(allFilter.getAttribute("aria-pressed")).toBe("true");
    expect(go.dataset["emphasis"]).toBeUndefined();

    fireEvent.pointerEnter(go, { pointerType: "mouse" });
    expect(go.dataset["emphasis"]).toBe("highlight");
    expect(react.dataset["emphasis"]).toBe("muted");

    fireEvent.click(go);
    expect(backendFilter.getAttribute("aria-pressed")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith("backend", "click");
    expect(go.dataset["emphasis"]).toBe("highlight");
    expect(react.dataset["emphasis"]).toBe("faded");

    fireEvent.pointerEnter(allFilter, { pointerType: "mouse" });
    expect(go.dataset["emphasis"]).toBeUndefined();
    expect(react.dataset["emphasis"]).toBeUndefined();
    expect(allFilter.dataset["active"]).toBe("true");

    fireEvent.pointerLeave(allFilter, { pointerType: "mouse" });
    expect(go.dataset["emphasis"]).toBe("highlight");
    expect(react.dataset["emphasis"]).toBe("faded");

    fireEvent.click(backendFilter);
    expect(allFilter.getAttribute("aria-pressed")).toBe("true");
    expect(onValueChange).toHaveBeenLastCalledWith(null, "click");
    expect(onValueChange).toHaveBeenCalledTimes(2);

    fireEvent.click(allFilter);
    expect(allFilter.getAttribute("aria-pressed")).toBe("true");
    expect(onValueChange).toHaveBeenCalledTimes(2);

    fireEvent.click(frontendFilter);
    expect(onValueChange).toHaveBeenLastCalledWith("frontend", "click");
    fireEvent.click(react);
    expect(onValueChange).toHaveBeenLastCalledWith(null, "click");
    expect(allFilter.getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps a category literally named 'all' distinct from the all-tags reset filter", () => {
    const onValueChange = vi.fn();
    render(
      <TagCloud
        allLabel="everything"
        groups={[
          { items: [{ name: "Core" }], label: "all" },
          { items: [{ name: "Extra" }], label: "other" },
        ]}
        onValueChange={onValueChange}
      />
    );

    const everything = screen.getByRole("button", { name: "everything" });
    const allCategoryButton = screen.getByRole("button", { name: "all" });
    const core = screen.getByRole("button", { name: "Core, all" });
    const extra = screen.getByRole("button", { name: "Extra, other" });

    expect(everything.getAttribute("aria-pressed")).toBe("true");
    expect(allCategoryButton.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(allCategoryButton);
    expect(onValueChange).toHaveBeenCalledWith("all", "click");
    expect(allCategoryButton.getAttribute("aria-pressed")).toBe("true");
    expect(everything.getAttribute("aria-pressed")).toBe("false");
    expect(core.dataset["emphasis"]).toBe("highlight");
    expect(extra.dataset["emphasis"]).toBe("faded");

    fireEvent.click(everything);
    expect(onValueChange).toHaveBeenLastCalledWith(null, "click");
    expect(everything.getAttribute("aria-pressed")).toBe("true");
    expect(extra.dataset["emphasis"]).toBeUndefined();
  });

  it("supports controlled value, defaultValue, and document-level Escape without hijacking inputs or open overlays", () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <>
        <TagCloud
          defaultValue="messaging"
          groups={sampleGroups}
          onValueChange={onValueChange}
        />
        <input aria-label="Search" />
      </>
    );

    const messaging = screen.getByRole("button", { name: "messaging" });
    expect(messaging.getAttribute("aria-pressed")).toBe("true");

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Search" }), {
      key: "Escape",
    });
    expect(messaging.getAttribute("aria-pressed")).toBe("true");
    expect(onValueChange).not.toHaveBeenCalled();

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, "escape");
    expect(
      screen.getByRole("button", { name: "all" }).getAttribute("aria-pressed")
    ).toBe("true");

    onValueChange.mockClear();
    fireEvent.pointerEnter(
      screen.getByRole("button", { name: "Go, backend" }),
      { pointerType: "mouse" }
    );
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBe("highlight");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBeUndefined();
    expect(onValueChange).not.toHaveBeenCalled();

    rerender(
      <>
        <TagCloud
          groups={sampleGroups}
          onValueChange={onValueChange}
          value="frontend"
        />
        <div role="tooltip">Active tooltip</div>
      </>
    );
    expect(
      screen
        .getByRole("button", { name: "frontend" })
        .getAttribute("aria-pressed")
    ).toBe("true");

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onValueChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "backend" }));
    expect(onValueChange).toHaveBeenLastCalledWith("backend", "click");
    expect(
      screen
        .getByRole("button", { name: "frontend" })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("ignores hidden overlays and scopes Escape to the focused TagCloud when multiple clouds are active", () => {
    const firstChange = vi.fn();
    const secondChange = vi.fn();
    render(
      <>
        <TagCloud
          defaultValue="backend"
          filterLabel="first cloud"
          groups={sampleGroups}
          onValueChange={firstChange}
        />
        <TagCloud
          defaultValue="frontend"
          filterLabel="second cloud"
          groups={sampleGroups}
          onValueChange={secondChange}
        />
        <div hidden role="tooltip">
          Hidden tooltip
        </div>
        <div style={{ display: "none" }}>
          <div role="tooltip">Ancestor-hidden tooltip</div>
        </div>
      </>
    );

    const firstGroup = screen.getByRole("group", { name: "first cloud" });
    const secondGroup = screen.getByRole("group", { name: "second cloud" });
    const firstBackend = within(firstGroup).getByRole("button", {
      name: "backend",
    });
    const secondFrontend = within(secondGroup).getByRole("button", {
      name: "frontend",
    });

    secondFrontend.focus();
    fireEvent.keyDown(secondFrontend, { key: "Escape" });

    expect(secondChange).toHaveBeenCalledExactlyOnceWith(null, "escape");
    expect(firstChange).not.toHaveBeenCalled();
    expect(firstBackend.getAttribute("aria-pressed")).toBe("true");

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(firstChange).toHaveBeenCalledExactlyOnceWith(null, "escape");
    expect(firstBackend.getAttribute("aria-pressed")).toBe("false");
  });

  it("drops stale word hover on controlled value updates and preserves filter focus when groups are prepended", () => {
    const { rerender } = render(
      <TagCloud groups={sampleGroups} value={null} />
    );

    const go = screen.getByRole("button", { name: "Go, backend" });
    const react = screen.getByRole("button", { name: "React, frontend" });
    fireEvent.pointerEnter(go, { pointerType: "mouse" });
    expect(go.dataset["emphasis"]).toBe("highlight");

    rerender(<TagCloud groups={sampleGroups} value="frontend" />);
    expect(react.dataset["emphasis"]).toBe("highlight");
    expect(go.dataset["emphasis"]).toBe("faded");

    rerender(<TagCloud groups={sampleGroups} value={null} />);
    expect(go.dataset["emphasis"]).toBeUndefined();

    rerender(<TagCloud groups={sampleGroups} value="frontend" />);
    const frontendFilter = screen.getByRole("button", { name: "frontend" });
    frontendFilter.focus();
    expect(document.activeElement).toBe(frontendFilter);

    rerender(
      <TagCloud
        groups={[
          { items: [{ name: "Docker", weight: 3 }], label: "infra" },
          ...sampleGroups,
        ]}
        value="frontend"
      />
    );
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "frontend" })
    );

    rerender(
      <>
        <TagCloud groups={sampleGroups} />
        <input aria-label="Outside" />
      </>
    );
    const allButton = screen.getByRole("button", { name: "all" });
    const backendButton = screen.getByRole("button", { name: "backend" });
    allButton.focus();
    fireEvent.keyDown(allButton, { key: "ArrowRight" });
    expect(document.activeElement).toBe(backendButton);
    expect(backendButton.tabIndex).toBe(0);
    expect(backendButton.dataset["active"]).toBe("true");

    rerender(
      <>
        <TagCloud groups={sampleGroups.slice(1)} />
        <input aria-label="Outside" />
      </>
    );
    const outsideInput = screen.getByRole("textbox", { name: "Outside" });
    outsideInput.focus();

    rerender(
      <>
        <TagCloud groups={sampleGroups} />
        <input aria-label="Outside" />
      </>
    );
    const restoredBackend = screen.getByRole("button", { name: "backend" });
    expect(document.activeElement).toBe(outsideInput);
    expect(restoredBackend.dataset["active"]).toBeUndefined();
    expect(restoredBackend.tabIndex).toBe(-1);
    expect(screen.getByRole("button", { name: "all" }).tabIndex).toBe(0);
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBeUndefined();
  });

  it("navigates filters with roving tabindex, previews on arrow keys, and clears on Escape", () => {
    render(<TagCloud groups={sampleGroups} />);

    const group = screen.getByRole("group", {
      name: "filter tags by category",
    });
    const buttons = within(group).getAllByRole("button");
    const [all, backend, frontend, messaging] = buttons;
    if (!all || !backend || !frontend || !messaging) {
      throw new Error("Expected four filter buttons");
    }

    expect(buttons.map((item) => item.tabIndex)).toStrictEqual([0, -1, -1, -1]);

    all.focus();
    fireEvent.keyDown(all, { key: "ArrowRight" });
    expect(document.activeElement).toBe(backend);
    expect(backend.tabIndex).toBe(0);
    expect(all.tabIndex).toBe(-1);
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBe("highlight");
    expect(
      screen.getByRole("button", { name: "React, frontend" }).dataset[
        "emphasis"
      ]
    ).toBe("faded");

    fireEvent.keyDown(backend, { key: "End" });
    expect(document.activeElement).toBe(messaging);
    fireEvent.keyDown(messaging, { key: "ArrowRight" });
    expect(document.activeElement).toBe(all);
    fireEvent.keyDown(all, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(messaging);
    fireEvent.keyDown(messaging, { key: "Home" });
    expect(document.activeElement).toBe(all);
    const noopEscape = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Escape",
    });
    all.dispatchEvent(noopEscape);
    expect(noopEscape.defaultPrevented).toBeFalsy();

    backend.focus();
    for (const init of [
      { ctrlKey: true, key: "End" },
      { altKey: true, key: "ArrowLeft" },
      { key: "ArrowRight", metaKey: true },
      { key: "Home", shiftKey: true },
    ]) {
      const event = new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...init,
      });
      backend.dispatchEvent(event);
      expect(event.defaultPrevented).toBeFalsy();
      expect(document.activeElement).toBe(backend);
    }

    fireEvent.click(backend);
    backend.focus();
    fireEvent.keyDown(backend, { key: "ArrowRight" });
    expect(document.activeElement).toBe(frontend);
    fireEvent.keyDown(frontend, { key: "Escape" });
    expect(all.getAttribute("aria-pressed")).toBe("true");
    expect(frontend.tabIndex).toBe(0);
    expect(all.tabIndex).toBe(-1);
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBeUndefined();

    fireEvent.click(frontend);
    fireEvent.click(frontend);
    expect(all.getAttribute("aria-pressed")).toBe("true");
    expect(frontend.tabIndex).toBe(0);
    expect(all.tabIndex).toBe(-1);

    fireEvent.blur(frontend, { relatedTarget: document.body });
    expect(all.tabIndex).toBe(0);
    expect(frontend.tabIndex).toBe(-1);

    all.focus();
    fireEvent.keyDown(all, { key: "ArrowRight" });
    expect(
      screen.getByRole("button", { name: "React, frontend" }).dataset[
        "emphasis"
      ]
    ).toBe("faded");
    fireEvent.blur(backend, { relatedTarget: document.body });
    expect(
      screen.getByRole("button", { name: "React, frontend" }).dataset[
        "emphasis"
      ]
    ).toBeUndefined();

    cleanup();
    const { container: rtlContainer } = render(
      <TagCloud dir="rtl" groups={sampleGroups} />
    );
    const rtlGroup = within(rtlContainer).getByRole("group", {
      name: "filter tags by category",
    });
    const [rtlAll, rtlBackend, rtlFrontend] =
      within(rtlGroup).getAllByRole("button");
    if (!rtlAll || !rtlBackend || !rtlFrontend) {
      throw new Error("Expected RTL filter buttons");
    }
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      direction: "rtl",
    } as CSSStyleDeclaration);
    rtlAll.focus();
    fireEvent.keyDown(rtlAll, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(rtlBackend);
    fireEvent.keyDown(rtlBackend, { key: "ArrowDown" });
    expect(document.activeElement).toBe(rtlFrontend);
    fireEvent.keyDown(rtlFrontend, { key: "ArrowRight" });
    expect(document.activeElement).toBe(rtlBackend);
  });

  it("renders static spans without a filter bar for a single group and keeps the proximity lens working", () => {
    const { container } = render(
      <TagCloud
        groups={[
          {
            items: [
              { name: "Go", weight: 4 },
              { name: "Rust", weight: 2 },
            ],
            label: "languages",
          },
        ]}
      />
    );

    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.queryAllByRole("button")).toHaveLength(0);

    const wordsContainer = container.querySelector(
      '[data-slot="tag-cloud-words"]'
    ) as HTMLDivElement;
    const words = [
      ...container.querySelectorAll<HTMLElement>(
        '[data-slot="tag-cloud-word"]'
      ),
    ];
    expect(words).toHaveLength(2);
    for (const [index, word] of words.entries()) {
      vi.spyOn(word, "getBoundingClientRect").mockReturnValue(
        makeRect(index * 100, 10, 80, 32)
      );
    }

    fireEvent.pointerMove(wordsContainer, {
      clientX: 40,
      clientY: 26,
      pointerType: "mouse",
    });
    expect(words[0]?.style.getPropertyValue("--lens")).toContain("scale(");

    act(() => {
      reducedMotion = true;
      notifyMotionChange();
    });
    expect(words[0]?.style.getPropertyValue("--lens")).toBe("");

    act(() => {
      reducedMotion = false;
      notifyMotionChange();
    });
    fireEvent.pointerLeave(wordsContainer, { pointerType: "mouse" });
    expect(words[0]?.style.getPropertyValue("--lens")).toBe("");
  });

  it("reflows lines on ResizeObserver width changes and tracks word category under a stationary pointer on scroll", () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    class MockResizeObserver {
      disconnect = vi.fn();
      observe = vi.fn();
      constructor(handler: ResizeObserverCallback) {
        resizeCallback = handler;
      }
    }
    vi.stubGlobal("ResizeObserver", MockResizeObserver);

    const { container } = render(
      <div data-category="messaging" data-testid="scroll-container">
        <TagCloud groups={sampleGroups} />
      </div>
    );
    const scrollContainer = screen.getByTestId("scroll-container");
    const wordsContainer = container.querySelector(
      '[data-slot="tag-cloud-words"]'
    ) as HTMLDivElement;
    const go = screen.getByRole("button", { name: "Go, backend" });
    const react = screen.getByRole("button", { name: "React, frontend" });

    let currentWidth = 592;
    vi.spyOn(wordsContainer, "clientWidth", "get").mockImplementation(
      () => currentWidth
    );
    vi.spyOn(go, "getBoundingClientRect").mockReturnValue(
      makeRect(10, 10, 80, 32)
    );
    vi.spyOn(react, "getBoundingClientRect").mockReturnValue(
      makeRect(110, 10, 80, 32)
    );

    const wideRowCount = wordsContainer.children.length;

    fireEvent.pointerEnter(go, { pointerType: "mouse" });
    fireEvent.pointerMove(wordsContainer, {
      clientX: 50,
      clientY: 20,
      pointerType: "mouse",
    });
    expect(go.dataset["emphasis"]).toBe("highlight");

    vi.spyOn(document, "elementFromPoint").mockReturnValue(react);
    fireEvent(scrollContainer, new Event("scroll"));
    expect(react.dataset["emphasis"]).toBe("highlight");
    expect(go.dataset["emphasis"]).toBe("muted");

    vi.spyOn(document, "elementFromPoint").mockReturnValue(document.body);
    fireEvent(scrollContainer, new Event("scroll"));
    expect(react.dataset["emphasis"]).toBeUndefined();
    expect(go.style.getPropertyValue("--lens")).toBe("");

    fireEvent.pointerEnter(go, { pointerType: "mouse" });
    fireEvent.pointerMove(wordsContainer, {
      clientX: 50,
      clientY: 20,
      pointerType: "mouse",
    });
    expect(go.dataset["emphasis"]).toBe("highlight");

    vi.spyOn(document, "elementFromPoint").mockReturnValue(go);
    currentWidth = 420;
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBe("highlight");

    vi.spyOn(document, "elementFromPoint").mockReturnValue(wordsContainer);
    currentWidth = 360;
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBe("highlight");
    expect(
      screen.getByRole("button", { name: "Kafka, messaging" }).dataset[
        "emphasis"
      ]
    ).toBe("muted");

    vi.spyOn(document, "elementFromPoint").mockReturnValue(
      screen.getByRole("button", { name: "React, frontend" })
    );
    fireEvent(scrollContainer, new Event("scroll"));
    expect(
      screen.getByRole("button", { name: "React, frontend" }).dataset[
        "emphasis"
      ]
    ).toBe("highlight");
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBe("muted");

    vi.spyOn(document, "elementFromPoint").mockReturnValue(document.body);
    currentWidth = 180;
    act(() => {
      resizeCallback?.([], {} as ResizeObserver);
    });
    expect(wordsContainer.children.length).toBeGreaterThan(wideRowCount);
    expect(
      screen.getByRole("button", { name: "Go, backend" }).dataset["emphasis"]
    ).toBeUndefined();
  });
});
