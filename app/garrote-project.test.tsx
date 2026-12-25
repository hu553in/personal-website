import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { GarroteProject } from './garrote-project';

const createMock2dContext = () => {
  const gradient = { addColorStop: vi.fn() };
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

const mockMediaQueries = (options: {
  forcedColors?: boolean;
  hoverFine?: boolean;
  prefersDark?: boolean;
  reducedMotion?: boolean;
}) => {
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    let matches = false;
    if (query === '(hover: hover) and (pointer: fine)') {
      matches = options.hoverFine ?? true;
    } else if (query === '(prefers-reduced-motion: reduce)') {
      matches = options.reducedMotion ?? false;
    } else if (query === '(forced-colors: active)') {
      matches = options.forcedColors ?? false;
    } else if (query === '(prefers-color-scheme: dark)') {
      matches = options.prefersDark ?? false;
    }

    return {
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches,
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    };
  });
};

const bloodCanvasSelector = 'canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]';

const getPlate = () => {
  const el = screen.getByRole('heading', { level: 3, name: 'Garrote' }).closest('.garrote-plate');
  if (!(el instanceof HTMLElement)) {
    throw new TypeError('Expected .garrote-plate container');
  }
  return el;
};

describe('GarroteProject blood rain backdrop', () => {
  let frames: Map<number, FrameRequestCallback>;
  let nextFrameId: number;
  let nowMs: number;
  let ctx: CanvasRenderingContext2D;

  const stepFrames = (count: number, dtMs = 16) => {
    for (let i = 0; i < count; i += 1) {
      const pending = [...frames.entries()];
      frames.clear();
      nowMs += dtMs;
      for (const [, callback] of pending) {
        callback(nowMs);
      }
    }
  };

  beforeEach(() => {
    vi.useFakeTimers();
    frames = new Map();
    nextFrameId = 1;
    nowMs = 100;
    ctx = createMock2dContext();

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      (() => ctx) as unknown as HTMLCanvasElement['getContext']
    );
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      const id = nextFrameId;
      nextFrameId += 1;
      frames.set(id, callback);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      frames.delete(id);
    });
    delete document.documentElement.dataset['colorScheme'];
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete document.documentElement.dataset['colorScheme'];
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('mounts the background blood canvas on hover after intent delay, adapts to resize and theme, and unmounts after fade-out', () => {
    mockMediaQueries({ hoverFine: true, prefersDark: false, reducedMotion: false });
    render(
      <GarroteProject
        metaItems={[
          { label: 'CLI tool' },
          { href: 'https://garrote.hu553in.dev', label: 'website' },
        ]}
        name='Garrote'
      >
        <p>Process and port killer.</p>
      </GarroteProject>
    );

    const plate = getPlate();

    expect(document.querySelector(bloodCanvasSelector)).toBeNull();

    // Pointer enters then leaves before intent delay: stays idle.
    fireEvent.pointerEnter(plate, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(60);
    });
    fireEvent.pointerLeave(plate, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(document.querySelector(bloodCanvasSelector)).toBeNull();

    // Sustained hover mounts portal canvas behind page content.
    fireEvent.pointerEnter(plate, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    const canvas = document.querySelector(bloodCanvasSelector);
    expect(canvas).not.toBeNull();
    expect(canvas?.parentElement).toBe(document.body);

    act(() => {
      stepFrames(15, 24);
      document.documentElement.dataset['colorScheme'] = 'dark';
      window.dispatchEvent(new Event('resize'));
      stepFrames(10, 24);
    });
    expect(ctx.fill).toHaveBeenCalled();

    // Pointer leaves: fades out smoothly and unmounts portal.
    fireEvent.pointerLeave(plate, { pointerType: 'mouse' });
    act(() => {
      stepFrames(50, 30);
    });
    expect(document.querySelector(bloodCanvasSelector)).toBeNull();
  });

  it('does not start on touch input, coarse pointers, reduced motion, or forced colors', () => {
    mockMediaQueries({ hoverFine: true, reducedMotion: false });
    const { unmount } = render(
      <GarroteProject metaItems={[{ label: 'CLI tool' }]} name='Garrote'>
        <p>Process and port killer.</p>
      </GarroteProject>
    );

    fireEvent.pointerEnter(getPlate(), { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(document.querySelector(bloodCanvasSelector)).toBeNull();
    unmount();

    for (const media of [
      { hoverFine: false, reducedMotion: false },
      { hoverFine: true, reducedMotion: true },
      { forcedColors: true, hoverFine: true, reducedMotion: false },
    ]) {
      mockMediaQueries(media);
      const rendered = render(
        <GarroteProject metaItems={[{ label: 'CLI tool' }]} name='Garrote'>
          <p>Process and port killer.</p>
        </GarroteProject>
      );
      fireEvent.pointerEnter(getPlate(), { pointerType: 'mouse' });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(document.querySelector(bloodCanvasSelector)).toBeNull();
      rendered.unmount();
    }
  });

  it('stops and clears immediately when the document becomes hidden', () => {
    mockMediaQueries({ hoverFine: true, reducedMotion: false });
    render(
      <GarroteProject metaItems={[{ label: 'CLI tool' }]} name='Garrote'>
        <p>Process and port killer.</p>
      </GarroteProject>
    );

    const plate = getPlate();

    fireEvent.pointerEnter(plate, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(150);
      stepFrames(5, 20);
    });
    expect(document.querySelector(bloodCanvasSelector)).not.toBeNull();

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(document.querySelector(bloodCanvasSelector)).toBeNull();
  });

  it('fades out when scrolling away without pointerleave or on window blur', () => {
    mockMediaQueries({ hoverFine: true, reducedMotion: false });
    render(
      <GarroteProject metaItems={[{ label: 'CLI tool' }]} name='Garrote'>
        <p>Process and port killer.</p>
      </GarroteProject>
    );

    const plate = getPlate();

    fireEvent.pointerEnter(plate, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(150);
      stepFrames(6, 20);
    });
    expect(document.querySelector(bloodCanvasSelector)).not.toBeNull();

    vi.spyOn(plate, 'matches').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    act(() => {
      stepFrames(50, 30);
    });
    expect(document.querySelector(bloodCanvasSelector)).toBeNull();

    fireEvent.pointerEnter(plate, { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    act(() => {
      stepFrames(6, 20);
    });
    expect(document.querySelector(bloodCanvasSelector)).not.toBeNull();

    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    act(() => {
      stepFrames(50, 30);
    });
    expect(document.querySelector(bloodCanvasSelector)).toBeNull();
  });
});
