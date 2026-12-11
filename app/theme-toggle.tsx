"use client";

import { useEffect } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { FaMoon, FaSun } from "react-icons/fa6";

import { useThemeTransition } from "@/hooks/use-theme-transition";
import { play } from "@/lib/sounds";

import { iconButtonClassName } from "./primitives";
import { site } from "./site-data";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

let maskPreloaded = false;

const preloadThemeTransitionMask = () => {
  if (
    maskPreloaded ||
    typeof document.startViewTransition !== "function" ||
    window.matchMedia(reducedMotionQuery).matches
  ) {
    return;
  }

  maskPreloaded = true;
  const image = new Image();
  image.addEventListener(
    "error",
    () => {
      maskPreloaded = false;
    },
    { once: true }
  );
  image.src = "/theme-toggle.gif";
};

const ThemeToggle = () => {
  const { resolvedTheme, setTheme, systemTheme } = useThemeTransition();

  // The viewport meta tags are media-based; keep their content in sync with
  // the resolved theme so the browser chrome follows manual switches too.
  useEffect(() => {
    if (!resolvedTheme) {
      return;
    }

    const color =
      resolvedTheme === "dark" ? site.themeColor.dark : site.themeColor.light;

    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute("content", color);
    }
  }, [resolvedTheme]);

  const getActiveTheme = (theme: string) =>
    theme === "system" ? (systemTheme ?? resolvedTheme) : theme;
  const toggle = () => {
    setTheme((currentTheme) => {
      const activeTheme = getActiveTheme(currentTheme);
      const nextTheme = activeTheme === "dark" ? "light" : "dark";

      // Keep following the OS when the next explicit choice already matches it.
      return nextTheme === systemTheme ? "system" : nextTheme;
    });
  };

  useHotkeys(
    "d",
    () => {
      play("toggle");
      toggle();
    },
    {
      ignoreEventWhen: (event) =>
        event.defaultPrevented || event.repeat || event.isComposing,
      preventDefault: true,
    },
    [resolvedTheme, setTheme, systemTheme]
  );

  return (
    <button
      aria-keyshortcuts="d"
      aria-label="toggle theme"
      title="toggle theme"
      data-cuelume-toggle="toggle"
      type="button"
      onClick={toggle}
      onFocus={preloadThemeTransitionMask}
      onPointerEnter={preloadThemeTransitionMask}
      className={iconButtonClassName}
    >
      <FaMoon aria-hidden="true" className="size-4 shrink-0 dark:hidden" />
      <FaSun aria-hidden="true" className="hidden size-4 shrink-0 dark:block" />
    </button>
  );
};

export { ThemeToggle };
