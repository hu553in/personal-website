import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import {
  createDrawing,
  mockAnimationFrame,
  mockIntersectionObserver,
  mockMediaQueries,
  mockResizeObserver,
} from '@/registry/default/ui/comet-progress.test-utils';

import Home from './page';
import { interests } from './profile-data';
import { colorScheme } from './theme-toggle';

const voomySrc = 'https://voomy.tv/opengraph-image?locale=en';
const t3UsageSrc =
  'https://raw.githubusercontent.com/hu553in/t3-usage/main/assets/screenshots/popover.svg';
const asciiCardLightSrc =
  'https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/light_mode.svg';
const asciiCardDarkSrc =
  'https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/dark_mode.svg';

const stubImagePreload = () => {
  const instances: (EventTarget & { src: string })[] = [];

  vi.stubGlobal(
    'Image',
    class extends EventTarget {
      src = '';

      constructor() {
        super();
        instances.push(this);
      }
    }
  );

  return instances;
};

const progress = (name: string) =>
  screen.getByRole('progressbar', { name }).getAttribute('aria-valuetext');

const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
    await Promise.resolve();
  });
};

const loadImage = async (image: HTMLElement) => {
  await act(async () => {
    fireEvent.load(image);
    await Promise.resolve();
  });
};

const expectLinkedItems = (
  list: HTMLElement,
  expected: readonly Readonly<{
    href: string;
    meta: string;
    note?: string;
    title: string;
  }>[]
) => {
  const items = within(list).getAllByRole('listitem');
  expect(items).toHaveLength(expected.length);
  for (const [index, entry] of expected.entries()) {
    const item = items[index];
    if (!item) {
      throw new Error(`Missing list item at index ${String(index)}`);
    }
    const scope = within(item);
    const link = scope.getByRole('link', { name: entry.title });
    expect(link.getAttribute('href')).toBe(entry.href);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
    expect(scope.getByText(entry.meta)).toBeDefined();
    expect(item.textContent).toBe(
      `${entry.title}${entry.note ? `(${entry.note})` : ''}${entry.meta}`
    );
  }
};

describe('inline latency previews', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('runs each comparison once at the stated durations and restarts on reopening', async () => {
    const media = mockMediaQueries();
    mockIntersectionObserver();
    const { frame, frames } = createDrawing();
    render(<Home />);
    const short = screen.getByRole('button', { name: '800 ms to 150 ms' });
    await click(short);
    expect(screen.getByRole('link', { name: 'Comet progress' }).getAttribute('href')).toBe(
      '/registry#comet-progress'
    );
    frame(0);
    frame(75);
    expect(progress('after')).toBe('50%');
    frame(150);
    expect(progress('after')).toBe('100%');
    expect(progress('before')).toBe('19%');
    frame(800);
    expect(progress('before')).toBe('100%');
    expect(frames.size).toBe(0);
    act(() => media.setReducedMotion(true));
    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
    act(() => media.setReducedMotion(false));
    frame(1300);
    expect(progress('before')).toBe('100%');

    await click(screen.getByRole('button', { name: '15 seconds to 500 ms' }));
    frame(1500);
    frame(1750);
    expect(progress('after')).toBe('50%');
    frame(2000);
    expect(progress('after')).toBe('100%');
    expect(progress('before')).toBe('3%');
    act(() => media.setReducedMotion(true));
    expect(frames.size).toBe(0);
    act(() => media.setReducedMotion(false));
    frame(16_500);
    expect(progress('before')).toBe('100%');

    await click(short);
    expect(progress('before')).toBe('0%');
  });
});

const spyImageComplete = () => vi.spyOn(HTMLImageElement.prototype, 'complete', 'get');

describe('inline image previews', () => {
  let completeSpy: ReturnType<typeof spyImageComplete>;

  beforeEach(() => {
    completeSpy = spyImageComplete().mockReturnValue(false);
  });

  afterEach(() => {
    cleanup();
    colorScheme.set('system');
    localStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders voomy, T3Usage, and ASCII profile card previews and swaps themed sources on theme change', async () => {
    act(() => {
      colorScheme.set('light');
    });
    render(<Home />);

    const voomyTrigger = screen.getByRole('button', { name: 'voomy preview' });
    expect(voomyTrigger.textContent).toBe('preview');
    await click(voomyTrigger);
    const voomyImage = screen.getByRole('img', {
      name: 'voomy creator platform card',
    });
    expect(voomyImage.getAttribute('src')).toBe(voomySrc);
    expect(voomyImage.getAttribute('width')).toBe('1200');
    expect(voomyImage.getAttribute('height')).toBe('630');

    const t3UsageTrigger = screen.getByRole('button', {
      name: 'T3Usage preview',
    });
    expect(t3UsageTrigger.textContent).toBe('preview');
    await click(t3UsageTrigger);
    const t3UsageImage = screen.getByRole('img', {
      name: 'T3Usage macOS menu bar popover',
    });
    expect(t3UsageImage.getAttribute('src')).toBe(t3UsageSrc);
    expect(t3UsageImage.getAttribute('width')).toBe('1158');
    expect(t3UsageImage.getAttribute('height')).toBe('786');

    const asciiTrigger = screen.getByRole('button', {
      name: 'ASCII profile card preview',
    });
    expect(asciiTrigger.textContent).toBe('preview');
    await click(asciiTrigger);
    const lightAsciiImage = screen.getByRole('img', {
      name: 'ASCII profile card',
    });
    expect(lightAsciiImage.getAttribute('src')).toBe(asciiCardLightSrc);
    expect(lightAsciiImage.getAttribute('width')).toBe('1195');
    expect(lightAsciiImage.getAttribute('height')).toBe('672');

    act(() => {
      colorScheme.set('dark');
    });
    const darkAsciiImage = screen.getByRole('img', {
      name: 'ASCII profile card',
    });
    expect(darkAsciiImage.getAttribute('src')).toBe(asciiCardDarkSrc);

    act(() => {
      colorScheme.set('light');
    });
    expect(screen.getByRole('img', { name: 'ASCII profile card' }).getAttribute('src')).toBe(
      asciiCardLightSrc
    );
  });

  it('shows an error fallback when loading fails and recovers on theme switch or reopen', async () => {
    act(() => {
      colorScheme.set('light');
    });
    render(<Home />);

    await click(screen.getByRole('button', { name: 'ASCII profile card preview' }));
    fireEvent.error(screen.getByRole('img', { name: 'ASCII profile card' }));
    expect(screen.queryByRole('img', { name: 'ASCII profile card' })).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Unable to load the preview.');

    act(() => {
      colorScheme.set('dark');
    });
    expect(screen.queryByRole('alert')).toBeNull();
    const darkAsciiImage = screen.getByRole('img', {
      name: 'ASCII profile card',
    });
    expect(darkAsciiImage.getAttribute('src')).toBe(asciiCardDarkSrc);
    fireEvent.load(darkAsciiImage);
    expect(screen.queryByRole('alert')).toBeNull();

    act(() => {
      colorScheme.set('light');
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('img', { name: 'ASCII profile card' }).getAttribute('src')).toBe(
      asciiCardLightSrc
    );

    const t3UsageTrigger = screen.getByRole('button', {
      name: 'T3Usage preview',
    });
    await click(t3UsageTrigger);
    fireEvent.error(screen.getByRole('img', { name: 'T3Usage macOS menu bar popover' }));
    expect(screen.getByRole('alert').textContent).toBe('Unable to load the preview.');

    await click(t3UsageTrigger);
    expect(screen.queryByRole('dialog')).toBeNull();

    await click(t3UsageTrigger);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(
      screen.getByRole('img', { name: 'T3Usage macOS menu bar popover' }).getAttribute('src')
    ).toBe(t3UsageSrc);
  });

  it('shows a delayed loading status for slow images, skips fast or decoded images, and resets across errors and theme switches', async () => {
    vi.useFakeTimers();
    act(() => {
      colorScheme.set('light');
    });
    render(<Home />);

    await click(screen.getByRole('button', { name: 'voomy preview' }));
    const voomyImage = screen.getByRole('img', {
      name: 'voomy creator platform card',
    });
    const voomyStatus = screen.getByRole('status');
    expect(voomyStatus.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(voomyStatus.textContent).toBe('');
    await loadImage(voomyImage);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(voomyStatus.textContent).toBe('');

    await click(screen.getByRole('button', { name: 'ASCII profile card preview' }));
    const asciiStatus = screen.getByRole('status');
    expect(asciiStatus.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(asciiStatus.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toBe(asciiStatus);
    expect(asciiStatus.textContent).toBe('Loading preview…');

    await loadImage(screen.getByRole('img', { name: 'ASCII profile card' }));
    expect(asciiStatus.textContent).toBe('');

    act(() => {
      colorScheme.set('dark');
    });
    const darkStatus = screen.getByRole('status');
    expect(darkStatus.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByRole('status')).toBe(darkStatus);
    expect(darkStatus.textContent).toBe('Loading preview…');

    fireEvent.error(screen.getByRole('img', { name: 'ASCII profile card' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('Unable to load the preview.');

    completeSpy.mockReturnValue(true);
    const naturalWidthSpy = vi
      .spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get')
      .mockReturnValue(1158);
    await click(screen.getByRole('button', { name: 'T3Usage preview' }));
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole('status').textContent).toBe('');

    naturalWidthSpy.mockReturnValue(0);
    await click(screen.getByRole('button', { name: 'voomy preview' }));
    expect(screen.getByRole('alert').textContent).toBe('Unable to load the preview.');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('does not revert a loaded preview back to loading when the delay timer fires in the same batch', async () => {
    vi.useFakeTimers();
    act(() => {
      colorScheme.set('light');
    });
    render(<Home />);

    await click(screen.getByRole('button', { name: 'voomy preview' }));
    const image = screen.getByRole('img', {
      name: 'voomy creator platform card',
    });
    const status = screen.getByRole('status');

    await act(async () => {
      fireEvent.load(image);
      await Promise.resolve();
      vi.advanceTimersByTime(250);
    });

    expect(status.textContent).toBe('');
    expect(status.dataset['previewStatus']).toBeUndefined();
  });

  it('preloads image previews once on hover or focus, retries after failure, and follows theme', async () => {
    vi.resetModules();
    const instances = stubImagePreload();
    const [{ default: FreshHome }, { colorScheme: freshColorScheme }] = await Promise.all([
      import('./page'),
      import('./theme-toggle'),
    ]);

    try {
      act(() => {
        freshColorScheme.set('light');
      });
      render(<FreshHome />);
      expect(instances).toStrictEqual([]);

      const latencyTrigger = screen.getByRole('button', {
        name: '800 ms to 150 ms',
      });
      fireEvent.pointerEnter(latencyTrigger);
      fireEvent.focus(latencyTrigger);
      expect(instances).toStrictEqual([]);

      const t3UsageTrigger = screen.getByRole('button', {
        name: 'T3Usage preview',
      });
      fireEvent.pointerEnter(t3UsageTrigger);
      expect(instances.map(entry => entry.src)).toStrictEqual([t3UsageSrc]);

      fireEvent.focus(t3UsageTrigger);
      expect(instances).toHaveLength(1);

      instances[0]?.dispatchEvent(new Event('error'));
      fireEvent.focus(t3UsageTrigger);
      expect(instances.map(entry => entry.src)).toStrictEqual([t3UsageSrc, t3UsageSrc]);

      fireEvent.pointerEnter(t3UsageTrigger);
      expect(instances).toHaveLength(2);

      const asciiTrigger = screen.getByRole('button', {
        name: 'ASCII profile card preview',
      });
      fireEvent.pointerEnter(asciiTrigger);
      fireEvent.focus(asciiTrigger);
      expect(instances.map(entry => entry.src)).toStrictEqual([
        t3UsageSrc,
        t3UsageSrc,
        asciiCardLightSrc,
      ]);

      act(() => {
        freshColorScheme.set('dark');
      });
      fireEvent.focus(asciiTrigger);
      expect(instances.map(entry => entry.src)).toStrictEqual([
        t3UsageSrc,
        t3UsageSrc,
        asciiCardLightSrc,
        asciiCardDarkSrc,
      ]);
    } finally {
      freshColorScheme.set('system');
    }
  });
});

describe('inline list previews', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens on click with movies and series groups, skips image preloading, closes on second click, and closes when another preview opens', async () => {
    const instances = stubImagePreload();
    render(<Home />);

    const trigger = screen.getByRole('button', { name: 'movies, series' });
    expect(trigger.dataset['trailing']).toBe(',');
    expect(trigger.closest('p')?.textContent).toBe(
      'An unreasonable amount of time watching movies, series, and obscure Twitch streams\u00A0— with my wife, always.'
    );

    fireEvent.pointerEnter(trigger);
    fireEvent.focus(trigger);
    expect(instances).toStrictEqual([]);

    await click(trigger);
    expect(instances).toStrictEqual([]);

    const dialog = screen.getByRole('dialog', { name: 'movies, series' });
    const popover = within(dialog);
    expect(popover.queryByRole('img')).toBeNull();
    expect(popover.getByText('top movies')).toBeDefined();
    expect(popover.getByText('top series')).toBeDefined();

    const screensInterest = interests.find(entry => entry.id === 'screens');
    const listPreview = screensInterest?.content.find(
      run => typeof run === 'object' && 'kind' in run && run.kind === 'list'
    );
    if (!listPreview || listPreview.kind !== 'list') {
      throw new Error('Expected movies/series list preview in profile data');
    }

    const lists = popover.getAllByRole('list');
    expect(lists).toHaveLength(listPreview.groups.length);
    for (const [groupIndex, group] of listPreview.groups.entries()) {
      expect(popover.getByText(group.label)).toBeDefined();
      const list = lists[groupIndex];
      if (!list) {
        throw new Error(`Missing list for group ${group.label}`);
      }
      expectLinkedItems(list, group.items);
    }

    await click(trigger);
    expect(screen.queryByRole('dialog')).toBeNull();

    await click(trigger);
    expect(screen.getByRole('dialog', { name: 'movies, series' })).toBeDefined();

    await click(screen.getByRole('button', { name: 'Borya the Welsh Corgi' }));
    expect(screen.queryByRole('dialog', { name: 'movies, series' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Borya the Welsh Corgi' })).toBeDefined();
  });

  it('reveals keyboard-focused links inside a scrolled list popover and centers an offscreen trigger', async () => {
    const frame = mockAnimationFrame();
    const resizeObserver = mockResizeObserver();
    render(<Home />);

    const trigger = screen.getByRole('button', { name: 'movies, series' });
    const scrollIntoView = vi.fn();
    trigger.scrollIntoView = scrollIntoView;
    await click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'movies, series' });
    const link = within(dialog).getByRole('link', { name: 'Loki' });

    Object.defineProperty(dialog, 'clientHeight', {
      configurable: true,
      value: 100,
    });
    dialog.scrollTop = 20;
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -10, 288, 100));
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -20, 80, 20));
    const linkRectSpy = vi
      .spyOn(link, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 120, 120, 20));
    const originalMatches = link.matches.bind(link);
    vi.spyOn(link, 'matches').mockImplementation(((selector: string) =>
      selector === ':focus-visible' ? true : originalMatches(selector)) as typeof link.matches);

    act(() => {
      link.focus();
    });
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'instant',
      block: 'center',
    });
    const scrolledDown = dialog.scrollTop;
    expect(scrolledDown).toBeGreaterThan(20);

    linkRectSpy.mockReturnValue(new DOMRect(0, -30, 120, 20));
    frame(16);
    expect(dialog.scrollTop).toBeLessThan(scrolledDown);

    fireEvent.blur(link);
    expect(resizeObserver.disconnect).toHaveBeenCalledOnce();
  });
});
