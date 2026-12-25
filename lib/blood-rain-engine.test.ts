import { afterEach, describe, expect, it, vi } from 'bun:test';

import {
  createBloodRainState,
  readDocumentTheme,
  renderBloodRain,
  resizeBloodRainState,
  resolveBloodRainPalette,
  setBloodRainActive,
  stepBloodRain,
} from './blood-rain-engine';

const createSeededRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
};

const createMockContext = () => {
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
    fillStyle: '' as string | CanvasGradient,
    globalAlpha: 1,
    lineTo: vi.fn(),
    moveTo: vi.fn(),
    restore: vi.fn(),
    rotate: vi.fn(),
    save: vi.fn(),
    translate: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
};

describe('blood rain engine', () => {
  afterEach(() => {
    delete document.documentElement.dataset['colorScheme'];
    delete document.documentElement.dataset['theme'];
    document.documentElement.classList.remove('dark', 'light');
    vi.restoreAllMocks();
  });

  it('seeds evenly spaced streams across contained surfaces without a safe zone', () => {
    const random = createSeededRandom(11);
    const state = createBloodRainState(600, 240, random);

    setBloodRainActive(state, true, random);

    expect(state.streams.length).toBeGreaterThanOrEqual(5);
    const xs = state.streams.map(stream => stream.tipX);
    expect(Math.min(...xs)).toBeLessThan(180);
    expect(Math.max(...xs)).toBeGreaterThan(420);
    expect(state.streams.every(stream => stream.alphaScale >= 0.72)).toBeTruthy();
  });

  it('seeds margin and subtle center streams when a safeZoneWidth is configured', () => {
    const random = createSeededRandom(42);
    const state = createBloodRainState(1440, 900, random, 664);

    setBloodRainActive(state, true, random);

    expect(state.streams.length).toBeGreaterThanOrEqual(8);
    const centerLeft = 1440 / 2 - 332;
    const centerRight = 1440 / 2 + 332;
    const centerStreams = state.streams.filter(
      stream => stream.tipX > centerLeft + 12 && stream.tipX < centerRight - 12
    );
    expect(centerStreams.length).toBeGreaterThanOrEqual(2);
    expect(centerStreams.every(stream => stream.alphaScale <= 0.4)).toBeTruthy();

    for (let i = 0; i < 120; i += 1) {
      expect(stepBloodRain(state, 16, random)).toBeTruthy();
    }

    expect(state.fade).toBe(1);
    expect(state.rimDepth).toBe(1);
    expect(state.streams.some(stream => stream.tipY > 120)).toBeTruthy();
  });

  it('fades out completely after deactivation and clears all streams to idle', () => {
    const random = createSeededRandom(7);
    const state = createBloodRainState(1440, 900, random, 664);

    setBloodRainActive(state, true, random);
    for (let i = 0; i < 30; i += 1) {
      stepBloodRain(state, 16, random);
    }
    expect(state.fade).toBe(1);

    setBloodRainActive(state, false, random);
    let running = true;
    for (let i = 0; i < 60 && running; i += 1) {
      running = stepBloodRain(state, 16, random);
    }

    expect(running).toBeFalsy();
    expect(state.fade).toBe(0);
    expect(state.rimDepth).toBe(0);
    expect(state.streams).toHaveLength(0);
  });

  it('rescales active streams proportionally on resize and updates safeZoneWidth', () => {
    const random = createSeededRandom(19);
    const state = createBloodRainState(1000, 800, random, 640);

    setBloodRainActive(state, true, random);
    stepBloodRain(state, 20, random);
    const beforeX = state.streams[0]?.tipX ?? 0;

    resizeBloodRainState(state, 500, 700, 0);

    expect(state.width).toBe(500);
    expect(state.height).toBe(700);
    expect(state.safeZoneWidth).toBe(0);
    expect(state.streams[0]?.tipX).toBeCloseTo(beforeX * 0.5, 4);

    // Non-finite inputs never poison state dimensions or simulation progress.
    const invalidState = createBloodRainState(Number.NaN, -10, random, Number.POSITIVE_INFINITY);
    expect(invalidState.width).toBe(1);
    expect(invalidState.height).toBe(1);
    expect(invalidState.safeZoneWidth).toBe(0);
    setBloodRainActive(invalidState, true, random);
    expect(stepBloodRain(invalidState, Number.NaN, random)).toBeTruthy();
    expect(Number.isFinite(invalidState.elapsedMs)).toBeTruthy();
  });

  it('renders layered streams, meniscus, rounded tips, and surge beads with default and custom palettes', () => {
    const random = createSeededRandom(99);
    const state = createBloodRainState(1280, 820, random, 664);
    const ctx = createMockContext();

    setBloodRainActive(state, true, random);
    for (let i = 0; i < 180; i += 1) {
      stepBloodRain(state, 16, random);
    }

    renderBloodRain(ctx, state, 'dark');
    renderBloodRain(ctx, state, 'light');
    renderBloodRain(ctx, state, 'light', { color: '#16a34a', depth: '#14532d' });

    expect(ctx.clearRect).toHaveBeenCalledTimes(3);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(3);
    expect(ctx.fill).toHaveBeenCalled();
    expect(ctx.arc).toHaveBeenCalled();
    expect(ctx.bezierCurveTo).toHaveBeenCalled();
    expect(ctx.ellipse).toHaveBeenCalled();

    const customLight = resolveBloodRainPalette('light', { color: '#16a34a', depth: '#14532d' });
    expect(customLight.core).toBe('#16a34a');
    expect(customLight.coreDark).toBe('#14532d');
    expect(customLight.haloAlpha).toBeLessThan(1);
    expect(customLight.washAlpha).toBeLessThan(1);

    const defaultDark = resolveBloodRainPalette('dark');
    expect(defaultDark.haloAlpha).toBe(1);
    expect(defaultDark.washAlpha).toBe(1);
  });

  it('reads document theme from data-color-scheme, data-theme, class list, and media preference', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
    } as MediaQueryList);

    document.documentElement.dataset['colorScheme'] = 'dark';
    expect(readDocumentTheme()).toBe('dark');

    document.documentElement.dataset['colorScheme'] = 'light';
    expect(readDocumentTheme()).toBe('light');

    delete document.documentElement.dataset['colorScheme'];
    document.documentElement.dataset['theme'] = 'dark';
    expect(readDocumentTheme()).toBe('dark');

    delete document.documentElement.dataset['theme'];
    document.documentElement.classList.add('dark');
    expect(readDocumentTheme()).toBe('dark');

    document.documentElement.classList.remove('dark');
    document.documentElement.classList.add('light');
    expect(readDocumentTheme()).toBe('light');

    document.documentElement.classList.remove('light');
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: true,
    } as MediaQueryList);
    expect(readDocumentTheme()).toBe('dark');
  });
});
