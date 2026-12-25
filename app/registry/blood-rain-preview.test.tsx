import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import * as sounds from '@/lib/sounds';

import type { BloodRainPresetKey } from './blood-rain-documentation';
import { bloodRainDocumentation, formatBloodRainUsage } from './blood-rain-documentation';
import { BloodRainPreview } from './blood-rain-preview';

const getUsageCode = () => screen.getByTestId('usage-code').textContent;

const installBlock = <pre data-testid='install-code'>{bloodRainDocumentation.installCommand}</pre>;

const usageBlocks: Readonly<Record<BloodRainPresetKey, React.ReactNode>> = {
  contained: <pre data-testid='usage-code'>{formatBloodRainUsage('contained')}</pre>,
  viewport: <pre data-testid='usage-code'>{formatBloodRainUsage('viewport')}</pre>,
};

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

describe(BloodRainPreview, () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(createMockCanvasContext());
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 560, 120)
    );
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      addEventListener: vi.fn(),
      matches: false,
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('starts idle in contained mode, switches presets, keeps one selected, and updates usage code', () => {
    render(<BloodRainPreview installBlock={installBlock} usageBlocks={usageBlocks} />);

    const installTab = screen.getByRole('tab', { name: 'install' });
    const useTab = screen.getByRole('tab', { name: 'use' });
    const sourceLink = screen.getByRole('link', { name: 'Blood rain source' });
    const stage = screen.getByRole('button', { name: 'Blood rain preview' });
    const presetGroup = screen.getByRole('group', { name: 'Blood rain preview presets' });
    const contained = screen.getByRole('button', { name: 'contained' });
    const viewport = screen.getByRole('button', { name: 'viewport' });

    expect(presetGroup.contains(contained)).toBeTruthy();
    expect(presetGroup.contains(viewport)).toBeTruthy();
    expect(installTab.getAttribute('aria-selected')).toBe('true');
    expect(sourceLink.getAttribute('href')).toBe(bloodRainDocumentation.sourceHref);
    expect(stage.getAttribute('aria-pressed')).toBe('false');
    expect(stage.dataset['cuelumeTap']).toBe('');
    expect(contained.getAttribute('aria-pressed')).toBe('true');
    expect(contained.dataset['cuelumeSelect']).toBe('');
    expect(viewport.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('hover me')).toBeTruthy();
    expect(screen.getByText('tap me')).toBeTruthy();
    expect(
      document.querySelector(
        'canvas[data-slot="blood-rain"][data-blood-rain-placement="contained"]'
      )
    ).not.toBeNull();
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();

    // Clicking the already active preset keeps it selected.
    fireEvent.click(contained);
    expect(contained.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(useTab);
    expect(getUsageCode()).toContain('ContainedCard');

    fireEvent.click(viewport);
    expect(viewport.getAttribute('aria-pressed')).toBe('true');
    expect(contained.getAttribute('aria-pressed')).toBe('false');
    expect(getUsageCode()).toContain('placement="viewport"');
    expect(
      document.body.querySelector(
        'canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]'
      )
    ).toBeNull();
  });

  it('activates on mouse hover, pins on click or tap, and dismisses on Escape, outside press, or hidden tab', () => {
    render(<BloodRainPreview installBlock={installBlock} usageBlocks={usageBlocks} />);

    const stage = screen.getByRole('button', { name: 'Blood rain preview' });
    const viewport = screen.getByRole('button', { name: 'viewport' });

    fireEvent.click(viewport);

    // Touch pointerenter does not trigger hover preview.
    fireEvent.pointerEnter(stage, { pointerType: 'touch' });
    expect(
      document.body.querySelector(
        'canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]'
      )
    ).toBeNull();

    // Mouse hover mounts viewport portal backdrop and invites pinning.
    fireEvent.pointerEnter(stage, { pointerType: 'mouse' });
    expect(screen.getByText('click to pin')).toBeTruthy();
    expect(
      document.body.querySelector(
        'canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]'
      )
    ).not.toBeNull();

    // Click pins the active state and survives pointerleave.
    fireEvent.click(stage);
    expect(stage.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('click to stop')).toBeTruthy();
    expect(screen.getByText('tap to stop')).toBeTruthy();
    fireEvent.pointerLeave(stage, { pointerType: 'mouse' });
    expect(stage.getAttribute('aria-pressed')).toBe('true');

    // Escape dismisses pinned state.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(stage.getAttribute('aria-pressed')).toBe('false');

    // Tap/click pins again, switching presets keeps it pinned, outside pointerdown dismisses.
    fireEvent.click(stage);
    expect(stage.getAttribute('aria-pressed')).toBe('true');
    fireEvent.pointerDown(viewport);
    expect(stage.getAttribute('aria-pressed')).toBe('true');
    fireEvent.pointerDown(document.body);
    expect(stage.getAttribute('aria-pressed')).toBe('false');

    // Hidden tab clears viewport backdrop immediately.
    fireEvent.click(stage);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(stage.getAttribute('aria-pressed')).toBe('false');
    expect(
      document.body.querySelector(
        'canvas[data-slot="blood-rain"][data-blood-rain-placement="viewport"]'
      )
    ).toBeNull();
  });

  it('supports roving focus across presets and plays select cues on keyboard tab navigation', () => {
    const playSpy = vi.spyOn(sounds, 'play').mockImplementation(() => {});
    render(<BloodRainPreview installBlock={installBlock} usageBlocks={usageBlocks} />);

    const contained = screen.getByRole('button', { name: 'contained' });
    const viewport = screen.getByRole('button', { name: 'viewport' });
    contained.focus();
    fireEvent.keyDown(contained, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(viewport);
    expect(contained.getAttribute('aria-pressed')).toBe('true');
    expect(viewport.getAttribute('aria-pressed')).toBe('false');

    playSpy.mockClear();
    const installTab = screen.getByRole('tab', { name: 'install' });
    installTab.focus();
    fireEvent.keyDown(installTab, { key: 'ArrowRight' });
    expect(playSpy).toHaveBeenCalledWith('select', {
      direction: 'forward',
      input: 'keyboard',
    });
  });

  it('disables the preview stage under forced colors while keeping presets interactive', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      query =>
        ({
          addEventListener: vi.fn(),
          matches: query === '(forced-colors: active)',
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );

    render(<BloodRainPreview installBlock={installBlock} usageBlocks={usageBlocks} />);

    const stage = screen.getByRole('button', { name: 'Blood rain preview' });
    expect(stage.hasAttribute('disabled')).toBeTruthy();
    expect(screen.getByText('disabled in forced colors')).toBeTruthy();
    expect(document.querySelector('canvas[data-slot="blood-rain"]')).toBeNull();
  });

  it('clears pinned state when reduced motion turns on and stays idle if turned back off', () => {
    let reducedMotion = false;
    const listeners = new Set<() => void>();

    vi.spyOn(window, 'matchMedia').mockImplementation(
      query =>
        ({
          addEventListener: (_event: string, listener: () => void) => {
            if (query === '(prefers-reduced-motion: reduce)') {
              listeners.add(listener);
            }
          },
          matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
          removeEventListener: (_event: string, listener: () => void) => {
            listeners.delete(listener);
          },
        }) as unknown as MediaQueryList
    );

    render(<BloodRainPreview installBlock={installBlock} usageBlocks={usageBlocks} />);

    const stage = screen.getByRole('button', { name: 'Blood rain preview' });
    fireEvent.click(stage);
    expect(stage.getAttribute('aria-pressed')).toBe('true');

    reducedMotion = true;
    act(() => {
      for (const listener of listeners) {
        listener();
      }
    });
    expect(stage.hasAttribute('disabled')).toBeTruthy();
    expect(stage.getAttribute('aria-pressed')).toBe('false');

    reducedMotion = false;
    act(() => {
      for (const listener of listeners) {
        listener();
      }
    });
    expect(stage.hasAttribute('disabled')).toBeFalsy();
    expect(stage.getAttribute('aria-pressed')).toBe('false');
  });
});
