import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, render } from '@testing-library/react';

import { BloodRain } from './blood-rain';

const createMockCanvasContext = () => {
  const gradient = {
    addColorStop: vi.fn(),
  };

  return {
    arc: vi.fn(),
    beginPath: vi.fn(),
    bezierCurveTo: vi.fn(),
    clearRect: vi.fn(),
    closePath: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    ellipse: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    fillStyle: '',
    globalAlpha: 1,
    lineTo: vi.fn(),
    moveTo: vi.fn(),
    restore: vi.fn(),
    rotate: vi.fn(),
    save: vi.fn(),
    setTransform: vi.fn(),
    translate: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
};

describe(BloodRain, () => {
  let rafQueue: Map<number, FrameRequestCallback>;
  let nextRafId: number;
  let reducedMotion = false;
  let forcedColors = false;
  let ctx: CanvasRenderingContext2D;
  let intersectionCallback: IntersectionObserverCallback | null = null;

  const stepFrames = (count: number, startMs = 0) => {
    let now = startMs;
    for (let i = 0; i < count; i += 1) {
      now += 20;
      const callbacks = [...rafQueue.values()];
      rafQueue.clear();
      for (const callback of callbacks) {
        callback(now);
      }
    }
    return now;
  };

  beforeEach(() => {
    rafQueue = new Map();
    nextRafId = 1;
    reducedMotion = false;
    forcedColors = false;
    intersectionCallback = null;
    ctx = createMockCanvasContext();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 560, 220)
    );
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      const id = nextRafId;
      nextRafId += 1;
      rafQueue.set(id, callback);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      rafQueue.delete(id);
    });
    vi.spyOn(window, 'matchMedia').mockImplementation(
      query =>
        ({
          addEventListener: vi.fn(),
          matches:
            (query.includes('prefers-reduced-motion: reduce') && reducedMotion) ||
            (query.includes('forced-colors: active') && forcedColors),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('renders an inline canvas in contained mode, runs frames while active, and pauses offscreen', () => {
    const originalIntersectionObserver = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = class {
      constructor(callback: IntersectionObserverCallback) {
        intersectionCallback = callback;
      }
      disconnect = vi.fn();
      observe = vi.fn();
      unobserve = vi.fn();
    } as unknown as typeof IntersectionObserver;

    try {
      const { container, rerender } = render(
        <div className='relative h-[220px] w-[560px]'>
          <BloodRain active />
        </div>
      );

      const canvas = container.querySelector<HTMLCanvasElement>('canvas[data-slot="blood-rain"]');
      expect(canvas).not.toBeNull();
      expect(canvas?.dataset['bloodRainPlacement']).toBe('contained');
      expect(rafQueue.size).toBe(1);

      const t = stepFrames(10, 0);
      expect(ctx.fill).toHaveBeenCalled();

      act(() => {
        intersectionCallback?.(
          [{ isIntersecting: false } as IntersectionObserverEntry],
          {} as IntersectionObserver
        );
      });
      expect(rafQueue.size).toBe(0);

      act(() => {
        intersectionCallback?.(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver
        );
      });
      expect(rafQueue.size).toBe(1);
      stepFrames(5, t);

      // Deactivating while offscreen clears immediately instead of resuming a ghost fade later.
      act(() => {
        intersectionCallback?.(
          [{ isIntersecting: false } as IntersectionObserverEntry],
          {} as IntersectionObserver
        );
      });
      expect(rafQueue.size).toBe(0);

      rerender(
        <div className='relative h-[220px] w-[560px]'>
          <BloodRain active={false} />
        </div>
      );
      act(() => {
        intersectionCallback?.(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver
        );
      });
      expect(rafQueue.size).toBe(0);
      // Scrolling offscreen mid-fade also clears immediately instead of replaying a ghost fade later.
      rerender(
        <div className='relative h-[220px] w-[560px]'>
          <BloodRain active />
        </div>
      );
      const t2 = stepFrames(10, t);
      rerender(
        <div className='relative h-[220px] w-[560px]'>
          <BloodRain active={false} />
        </div>
      );
      stepFrames(3, t2);
      act(() => {
        intersectionCallback?.(
          [{ isIntersecting: false } as IntersectionObserverEntry],
          {} as IntersectionObserver
        );
      });
      expect(rafQueue.size).toBe(0);
      act(() => {
        intersectionCallback?.(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver
        );
      });
      expect(rafQueue.size).toBe(0);
    } finally {
      globalThis.IntersectionObserver = originalIntersectionObserver;
    }
  });

  it('lazily mounts a body portal in viewport mode, fades out smoothly, and unmounts to idle', () => {
    const { rerender } = render(
      <BloodRain active={false} placement='viewport' safeZoneWidth={664} />
    );

    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();

    rerender(<BloodRain active placement='viewport' safeZoneWidth={664} />);
    const canvas = document.body.querySelector<HTMLCanvasElement>('canvas[data-slot="blood-rain"]');
    expect(canvas).not.toBeNull();
    expect(canvas?.dataset['bloodRainPlacement']).toBe('viewport');

    const t = stepFrames(20, 0);
    expect(ctx.fill).toHaveBeenCalled();

    rerender(<BloodRain active={false} placement='viewport' safeZoneWidth={664} />);
    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).not.toBeNull();

    act(() => {
      stepFrames(50, t);
    });
    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();

    // Deactivating before any frame renders unmounts immediately instead of sticking on fade = 0.
    rerender(<BloodRain active placement='viewport' safeZoneWidth={664} />);
    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).not.toBeNull();
    rerender(<BloodRain active={false} placement='viewport' safeZoneWidth={664} />);
    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();
  });

  it('pauses active rain on hidden tabs and clears immediately when deactivated while hidden', () => {
    const { rerender } = render(<BloodRain active placement='viewport' />);
    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).not.toBeNull();

    stepFrames(10, 0);

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(rafQueue.size).toBe(0);

    rerender(<BloodRain active={false} placement='viewport' />);
    expect(document.body.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();
  });

  it('stays unmounted under prefers-reduced-motion or forced-colors', () => {
    reducedMotion = true;
    const { container, rerender } = render(<BloodRain active />);
    expect(container.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();

    reducedMotion = false;
    forcedColors = true;
    rerender(<BloodRain active />);
    expect(container.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();
  });
});
