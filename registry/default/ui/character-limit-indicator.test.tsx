import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CharacterLimitIndicator } from "./character-limit-indicator";

const pressKey = (
  target: EventTarget,
  key: string,
  init?: KeyboardEventInit
) => {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key,
    ...init,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
};

describe("character limit indicator", () => {
  afterEach(() => {
    cleanup();
    document.documentElement.style.scrollPaddingTop = "";
    vi.restoreAllMocks();
  });

  it("hides at zero or invalid limits and tracks partial and full states on the trigger", () => {
    const { rerender } = render(
      <CharacterLimitIndicator currentLength={0} maxLength={4} />
    );
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<CharacterLimitIndicator currentLength={2} maxLength={0} />);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<CharacterLimitIndicator currentLength={2} maxLength={4} />);
    const partial = screen.getByRole("button", {
      name: "used 2 of 4 allowed characters",
    });
    expect(partial.dataset["state"]).toBe("partial");
    expect(screen.queryByRole("progressbar")).toBeNull();

    rerender(<CharacterLimitIndicator currentLength={4} maxLength={4} />);
    const full = screen.getByRole("button", {
      name: "used 4 of 4 allowed characters",
    });
    expect(full.dataset["state"]).toBe("full");

    rerender(<CharacterLimitIndicator currentLength={0} maxLength={4} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("supports hover, click, keyboard, outside click, and Escape dismissal with tooltip semantics", () => {
    render(<CharacterLimitIndicator currentLength={12} maxLength={40} />);

    const trigger = screen.getByRole("button", {
      name: "used 12 of 40 allowed characters",
    });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-label")).toBe(
      "used 12 of 40 allowed characters"
    );
    expect(trigger.getAttribute("aria-labelledby")).toBeNull();

    fireEvent.pointerEnter(trigger, { pointerType: "mouse" });
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toBe("used 12 of 40 allowed characters");
    expect(trigger.getAttribute("aria-label")).toBeNull();
    expect(trigger.getAttribute("aria-labelledby")).toBe(tooltip.id);
    expect(
      screen.getByRole("button", {
        description: "",
        name: "used 12 of 40 allowed characters",
      })
    ).toBe(trigger);

    fireEvent.pointerLeave(trigger, {
      pointerType: "mouse",
      relatedTarget: tooltip,
    });
    expect(screen.getByRole("tooltip")).toBeTruthy();

    fireEvent.pointerLeave(tooltip, {
      pointerType: "mouse",
      relatedTarget: document.body,
    });
    expect(screen.queryByRole("tooltip")).toBeNull();

    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    fireEvent.keyDown(trigger, { key: " " });
    expect(screen.getByRole("tooltip")).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("stays inspectable via touch and keyboard inside a disabled fieldset", () => {
    render(
      <fieldset disabled>
        <input aria-label="Bio" defaultValue="test" disabled maxLength={4} />
        <CharacterLimitIndicator currentLength={4} maxLength={4} />
      </fieldset>
    );

    const input = screen.getByRole("textbox", {
      name: "Bio",
    }) as HTMLInputElement;
    expect(input.disabled).toBeTruthy();

    const trigger = screen.getByRole("button", {
      name: "used 4 of 4 allowed characters",
    });
    expect(trigger.tagName).not.toBe("BUTTON");

    fireEvent.pointerEnter(trigger, { pointerType: "touch" });
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.click(trigger);
    expect(screen.getByRole("tooltip").textContent).toBe(
      "used 4 of 4 allowed characters"
    );

    fireEvent.click(trigger);
    expect(screen.queryByRole("tooltip")).toBeNull();

    trigger.focus();
    expect(document.activeElement).toBe(trigger);
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(screen.getByRole("tooltip")).toBeTruthy();
  });

  it("accounts for scrollPaddingTop and available horizontal space when choosing placement", () => {
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(1024);
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(768);
    document.documentElement.style.scrollPaddingTop = "64px";

    render(
      <CharacterLimitIndicator
        currentLength={10}
        formatLabel={(current, max) => `${String(current)} / ${String(max)}`}
        maxLength={20}
      />
    );

    const trigger = screen.getByRole("button", { name: "10 / 20" });
    const rectSpy = vi
      .spyOn(trigger, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(212, 80, 28, 28));

    fireEvent.click(trigger);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toBe("10 / 20");
    expect(tooltip.dataset["side"]).toBe("bottom");
    expect(tooltip.dataset["align"]).toBe("start");

    fireEvent.click(trigger);
    vi.spyOn(window, "innerWidth", "get").mockReturnValue(320);
    rectSpy.mockReturnValue(new DOMRect(264, 300, 28, 28));

    fireEvent.click(trigger);
    const rightAligned = screen.getByRole("tooltip");
    expect(rightAligned.dataset["side"]).toBe("top");
    expect(rightAligned.dataset["align"]).toBe("end");
    expect(rightAligned.style.maxWidth).toBe("276px");

    fireEvent.click(trigger);
    rectSpy.mockReturnValue(new DOMRect(146, 300, 28, 28));
    fireEvent.click(trigger);
    const centered = screen.getByRole("tooltip");
    expect(centered.dataset["align"]).toBe("end");
    expect(centered.style.maxWidth).toBe("158px");

    rectSpy.mockReturnValue(new DOMRect(10, 40, 28, 28));
    fireEvent(window, new Event("resize"));
    const resized = screen.getByRole("tooltip");
    expect(resized.dataset["side"]).toBe("bottom");
    expect(resized.dataset["align"]).toBe("start");
    expect(resized.style.maxWidth).toBe("288px");
  });

  it("marks over-limit values as full while displaying the true count and clamps fallback thickness", () => {
    const { container } = render(
      <CharacterLimitIndicator
        currentLength={15}
        maxLength={10}
        size={2}
        thickness={0}
      />
    );

    const trigger = screen.getByRole("button", {
      name: "used 15 of 10 allowed characters",
    });
    expect(trigger.dataset["state"]).toBe("full");
    const circles = container.querySelectorAll("circle");
    expect(circles).toHaveLength(2);
    for (const circle of circles) {
      expect(circle.getAttribute("stroke-width")).toBe("1");
      expect(Number(circle.getAttribute("r"))).toBeGreaterThanOrEqual(0);
    }
  });

  it("ignores modified and composing keys and prevents scrolling on repeated Space", () => {
    render(<CharacterLimitIndicator currentLength={12} maxLength={40} />);

    const trigger = screen.getByRole("button", {
      name: "used 12 of 40 allowed characters",
    });

    trigger.focus();

    for (const init of [
      { altKey: true },
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { isComposing: true },
    ]) {
      for (const key of ["Enter", " "]) {
        const event = pressKey(trigger, key, init);
        expect(event.defaultPrevented).toBeFalsy();
        expect(screen.queryByRole("tooltip")).toBeNull();
      }
    }

    expect(pressKey(trigger, " ").defaultPrevented).toBeTruthy();
    expect(screen.getByRole("tooltip")).toBeTruthy();

    for (const key of [" ", "Enter"]) {
      expect(
        pressKey(trigger, key, { repeat: true }).defaultPrevented
      ).toBeTruthy();
      expect(screen.getByRole("tooltip")).toBeTruthy();
    }

    for (const init of [{ ctrlKey: true }, { isComposing: true }]) {
      expect(pressKey(document, "Escape", init).defaultPrevented).toBeFalsy();
      expect(screen.getByRole("tooltip")).toBeTruthy();
    }

    expect(pressKey(document, "Escape").defaultPrevented).toBeTruthy();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("dismisses a hovered indicator when focus moves to a sibling indicator", () => {
    render(
      <>
        <CharacterLimitIndicator currentLength={12} maxLength={40} />
        <CharacterLimitIndicator currentLength={47} maxLength={200} />
      </>
    );

    const first = screen.getByRole("button", {
      name: "used 12 of 40 allowed characters",
    });
    const second = screen.getByRole("button", {
      name: "used 47 of 200 allowed characters",
    });

    fireEvent.pointerEnter(first, { pointerType: "mouse" });
    fireEvent.click(first);
    expect(screen.getByRole("tooltip").textContent).toBe(
      "used 12 of 40 allowed characters"
    );

    act(() => {
      second.focus();
    });
    expect(screen.queryByRole("tooltip")).toBeNull();

    pressKey(second, "Enter");
    expect(screen.getAllByRole("tooltip")).toHaveLength(1);
    expect(screen.getByRole("tooltip").textContent).toBe(
      "used 47 of 200 allowed characters"
    );

    pressKey(second, "Escape");
    expect(screen.queryByRole("tooltip")).toBeNull();

    // Reverse sequence: focus second first, hover first, then activate second with Enter.
    fireEvent.pointerEnter(first, { pointerType: "mouse" });
    expect(screen.getByRole("tooltip").textContent).toBe(
      "used 12 of 40 allowed characters"
    );
    pressKey(second, "Enter");
    expect(screen.getAllByRole("tooltip")).toHaveLength(1);
    expect(screen.getByRole("tooltip").textContent).toBe(
      "used 47 of 200 allowed characters"
    );

    // Hovering first while second is pinned keeps only the newly opened tooltip visible.
    fireEvent.pointerLeave(first, { pointerType: "mouse" });
    fireEvent.pointerEnter(first, { pointerType: "mouse" });
    expect(screen.getAllByRole("tooltip")).toHaveLength(1);
    expect(screen.getByRole("tooltip").textContent).toBe(
      "used 12 of 40 allowed characters"
    );
  });
});
