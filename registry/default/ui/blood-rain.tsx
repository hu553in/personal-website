'use client';

import type { ComponentProps } from 'react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { useReducedMotion } from '@/hooks/use-reduced-motion';
import type {
  BloodRainPaletteOverrides,
  BloodRainState,
  BloodRainTheme,
} from '@/lib/blood-rain-engine';
import {
  createBloodRainState,
  readDocumentTheme,
  renderBloodRain,
  resizeBloodRainState,
  setBloodRainActive,
  stepBloodRain,
} from '@/lib/blood-rain-engine';
import { cn } from '@/lib/utils';

type BloodRainPlacement = 'contained' | 'viewport';
type BloodRainColorScheme = 'auto' | BloodRainTheme;

type BloodRainProps = Omit<ComponentProps<'canvas'>, 'children' | 'ref'> & {
  active?: boolean;
  placement?: BloodRainPlacement;
  safeZoneWidth?: number;
  theme?: BloodRainColorScheme;
};

const maxDevicePixelRatio = 2;
const forcedColorsQuery = '(forced-colors: active)';

const subscribeForcedColors = (notify: () => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const query = window.matchMedia(forcedColorsQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

const getForcedColorsSnapshot = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(forcedColorsQuery).matches;

const useForcedColors = () =>
  useSyncExternalStore(subscribeForcedColors, getForcedColorsSnapshot, () => false);

const readCanvasPaletteOverrides = (canvas: HTMLCanvasElement): BloodRainPaletteOverrides => {
  const styles = getComputedStyle(canvas);
  const color = styles.getPropertyValue('--blood-rain-color').trim();
  const depth = styles.getPropertyValue('--blood-rain-depth').trim();
  return {
    ...(color ? { color } : {}),
    ...(depth ? { depth } : {}),
  };
};

const firstPositive = (...values: readonly (number | undefined)[]) =>
  values.find(value => typeof value === 'number' && value > 0) ?? 0;

const measureCanvasBox = (canvas: HTMLCanvasElement, placement: BloodRainPlacement) => {
  if (placement === 'viewport') {
    return {
      height: window.innerHeight,
      width: window.innerWidth,
    };
  }

  const rect = canvas.getBoundingClientRect();
  return {
    height: Math.round(
      firstPositive(rect.height, canvas.clientHeight, canvas.parentElement?.clientHeight)
    ),
    width: Math.round(
      firstPositive(rect.width, canvas.clientWidth, canvas.parentElement?.clientWidth)
    ),
  };
};

type BloodRainCanvasProps = Omit<
  BloodRainProps,
  'active' | 'placement' | 'safeZoneWidth' | 'theme'
> &
  Readonly<{
    active: boolean;
    onIdle: () => void;
    placement: BloodRainPlacement;
    safeZoneWidth: number;
    theme: BloodRainColorScheme;
  }>;

const BloodRainCanvas = ({
  active,
  className,
  onIdle,
  placement,
  safeZoneWidth,
  theme,
  ...props
}: BloodRainCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<BloodRainState | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const activeRef = useRef(active);
  const safeZoneWidthRef = useRef(safeZoneWidth);
  const themeRef = useRef(theme);
  const resolvedThemeRef = useRef<BloodRainTheme>('light');
  const paletteOverridesRef = useRef<BloodRainPaletteOverrides>({});
  const isVisibleRef = useRef(true);
  const startLoopRef = useRef<(() => void) | null>(null);
  const clearAndIdleRef = useRef<(() => void) | null>(null);
  const refreshThemeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeRef.current = active;
    const state = stateRef.current;
    if (!state) {
      if (!active) {
        onIdle();
      }
      return;
    }

    if (!active && (document.hidden || !isVisibleRef.current)) {
      clearAndIdleRef.current?.();
      return;
    }

    setBloodRainActive(state, active);
    if (!active && state.fade <= 0) {
      clearAndIdleRef.current?.();
      return;
    }
    if ((active || state.fade > 0) && isVisibleRef.current && !document.hidden) {
      startLoopRef.current?.();
    }
  }, [active, onIdle]);

  useEffect(() => {
    safeZoneWidthRef.current = safeZoneWidth;
    const state = stateRef.current;
    if (state) {
      resizeBloodRainState(state, state.width, state.height, safeZoneWidth);
    }
  }, [safeZoneWidth]);

  useEffect(() => {
    themeRef.current = theme;
    refreshThemeRef.current?.();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (!activeRef.current) {
        onIdle();
      }
      return;
    }

    let isMeasurable = false;

    const refreshTheme = () => {
      resolvedThemeRef.current =
        themeRef.current === 'auto' ? readDocumentTheme() : themeRef.current;
      paletteOverridesRef.current = readCanvasPaletteOverrides(canvas);
    };

    const stopLoop = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastFrameRef.current = null;
    };

    const clearAndIdle = () => {
      stopLoop();
      const state = stateRef.current;
      if (state) {
        setBloodRainActive(state, false);
        state.fade = 0;
        state.rimDepth = 0;
        state.streams = [];
        ctx.clearRect(0, 0, state.width, state.height);
      }
      onIdle();
    };

    const tick = (now: number) => {
      const state = stateRef.current;
      if (!state || !isMeasurable || !isVisibleRef.current || document.hidden) {
        stopLoop();
        return;
      }

      const dt = lastFrameRef.current === null ? 16 : now - lastFrameRef.current;
      lastFrameRef.current = now;

      const keepRunning = stepBloodRain(state, dt);
      renderBloodRain(ctx, state, resolvedThemeRef.current, paletteOverridesRef.current);

      if (keepRunning) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        stopLoop();
        onIdle();
      }
    };

    const startLoop = () => {
      if (rafRef.current === null && isMeasurable && isVisibleRef.current && !document.hidden) {
        lastFrameRef.current = null;
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    const syncCanvasSize = () => {
      const { height, width } = measureCanvasBox(canvas, placement);
      if (width <= 0 || height <= 0) {
        isMeasurable = false;
        if (activeRef.current) {
          stopLoop();
        } else {
          clearAndIdle();
        }
        return;
      }

      isMeasurable = true;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDevicePixelRatio);
      const pixelWidth = Math.round(width * dpr);
      const pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (stateRef.current) {
        resizeBloodRainState(stateRef.current, width, height, safeZoneWidthRef.current);
      } else {
        stateRef.current = createBloodRainState(
          width,
          height,
          Math.random,
          safeZoneWidthRef.current
        );
        setBloodRainActive(stateRef.current, activeRef.current);
      }

      if (
        (activeRef.current || stateRef.current.fade > 0) &&
        isVisibleRef.current &&
        !document.hidden
      ) {
        startLoop();
      }
    };

    startLoopRef.current = startLoop;
    clearAndIdleRef.current = clearAndIdle;
    refreshThemeRef.current = refreshTheme;
    isVisibleRef.current = true;
    refreshTheme();
    syncCanvasSize();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (activeRef.current) {
          stopLoop();
        } else {
          clearAndIdle();
        }
        return;
      }

      const state = stateRef.current;
      if (state && (activeRef.current || state.fade > 0) && isVisibleRef.current) {
        startLoop();
      }
    };

    const themeObserver = new MutationObserver(refreshTheme);
    for (let node: Element | null = canvas; node; node = node.parentElement) {
      themeObserver.observe(node, {
        attributeFilter: ['class', 'data-color-scheme', 'data-theme', 'style'],
        attributes: true,
      });
    }

    const colorSchemeQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    colorSchemeQuery?.addEventListener('change', refreshTheme);

    let resizeObserver: ResizeObserver | undefined;
    if (placement === 'contained' && typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(syncCanvasSize);
      resizeObserver.observe(canvas);
    }

    let intersectionObserver: IntersectionObserver | undefined;
    if (placement === 'contained' && typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(entries => {
        const entry = entries.at(-1);
        if (!entry) {
          return;
        }
        isVisibleRef.current = entry.isIntersecting;
        if (!entry.isIntersecting) {
          if (activeRef.current) {
            stopLoop();
          } else {
            clearAndIdle();
          }
          return;
        }
        const state = stateRef.current;
        if (state && (activeRef.current || state.fade > 0) && !document.hidden) {
          startLoop();
        }
      });
      intersectionObserver.observe(canvas);
    }

    window.addEventListener('resize', syncCanvasSize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      startLoopRef.current = null;
      clearAndIdleRef.current = null;
      refreshThemeRef.current = null;
      stateRef.current = null;
      themeObserver.disconnect();
      colorSchemeQuery?.removeEventListener('change', refreshTheme);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopLoop();
    };
  }, [onIdle, placement]);

  const canvas = (
    <canvas
      {...props}
      aria-hidden='true'
      className={cn(
        'pointer-events-none size-full forced-color-adjust-none',
        placement === 'viewport' ? 'fixed inset-0 z-0' : 'absolute inset-0',
        className
      )}
      data-blood-rain-placement={placement}
      data-slot='blood-rain'
      ref={canvasRef}
    />
  );

  if (placement === 'viewport') {
    return createPortal(canvas, document.body);
  }

  return canvas;
};

const BloodRain = ({
  active = true,
  placement = 'contained',
  safeZoneWidth = 0,
  theme = 'auto',
  ...props
}: BloodRainProps) => {
  const reducedMotion = useReducedMotion(true);
  const forcedColors = useForcedColors();
  const disabled = reducedMotion || forcedColors;
  const [fading, setFading] = useState(false);
  const [previousActive, setPreviousActive] = useState(active);
  const [previousPlacement, setPreviousPlacement] = useState(placement);

  if (disabled || placement !== previousPlacement) {
    if (placement !== previousPlacement) {
      setPreviousPlacement(placement);
    }
    if (active !== previousActive) {
      setPreviousActive(active);
    }
    if (fading) {
      setFading(false);
    }
  } else if (active !== previousActive) {
    setPreviousActive(active);
    setFading(!active);
  }

  const handleIdle = useCallback(() => {
    setFading(false);
  }, []);

  if (disabled) {
    return null;
  }

  if (placement === 'viewport' && !active && !fading) {
    return null;
  }

  return (
    <BloodRainCanvas
      key={placement}
      {...props}
      active={active}
      onIdle={handleIdle}
      placement={placement}
      safeZoneWidth={safeZoneWidth}
      theme={theme}
    />
  );
};

export { BloodRain };
export type { BloodRainColorScheme, BloodRainPlacement, BloodRainProps };
export type { BloodRainTheme } from '@/lib/blood-rain-engine';
