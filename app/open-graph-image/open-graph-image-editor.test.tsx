import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { OpenGraphImageEditor } from './open-graph-image-editor';

const imageTitle = (image: Element | null) =>
  image instanceof HTMLImageElement
    ? new URL(image.src, 'https://example.com').searchParams.get('title')
    : null;

const loadImage = async (image: HTMLElement) => {
  await act(async () => {
    fireEvent.load(image);
    await Promise.resolve();
  });
};

const renderEditor = () =>
  act(async () => {
    const view = render(<OpenGraphImageEditor />);
    await Promise.resolve();
    return view;
  });

const spyImageComplete = () => vi.spyOn(HTMLImageElement.prototype, 'complete', 'get');

describe('Open Graph editor', () => {
  let completeSpy: ReturnType<typeof spyImageComplete>;

  beforeEach(() => {
    completeSpy = spyImageComplete().mockReturnValue(false);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('downloads current text while debouncing the preview, hides failed images, and clears obsolete errors', async () => {
    vi.useFakeTimers();
    await renderEditor();
    const oldImage = screen.getByRole('img');
    fireEvent.input(screen.getByLabelText('title'), {
      target: { value: 'Pending title' },
    });
    expect(screen.getByRole('img')).toBe(oldImage);
    fireEvent.error(oldImage);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.input(screen.getByLabelText('title'), {
      target: { value: 'R&D + tools' },
    });
    const download = screen.getByRole('link', { name: 'download PNG' });
    const downloadUrl = new URL(download.getAttribute('href') ?? '', 'https://example.com');
    expect(downloadUrl.searchParams.get('title')).toBe('R&D + tools');
    expect(downloadUrl.searchParams.get('download')).toBe('1');
    expect(screen.queryByRole('img')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    const newImage = screen.getByRole('img');
    expect(
      new URL(newImage.getAttribute('src') ?? '', 'https://example.com').searchParams.get('title')
    ).toBe('R&D + tools');
    await loadImage(newImage);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.error(newImage);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('delays the initial loading status until 250 ms and clears it on load', async () => {
    vi.useFakeTimers();
    await renderEditor();

    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(status.textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Loading preview…');

    await loadImage(screen.getByRole('img'));
    expect(status.textContent).toBe('');
  });

  it('keeps the previous preview visible during edits, announces slow updates, and clears stale backdrops on load or error', async () => {
    vi.useFakeTimers();
    const { container } = await renderEditor();

    const status = screen.getByRole('status');
    const initialImage = screen.getByRole('img');
    const initialTitle = imageTitle(initialImage);
    await loadImage(initialImage);
    expect(container.querySelector('img[aria-hidden="true"]')).toBeNull();

    fireEvent.input(screen.getByLabelText('title'), {
      target: { value: 'Second pass' },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    const backdrop = container.querySelector('img[aria-hidden="true"]');
    expect(imageTitle(backdrop)).toBe(initialTitle);
    const secondImage = screen.getByRole('img');
    expect(imageTitle(secondImage)).toBe('Second pass');
    expect(status.textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(status.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Updating preview…');

    await loadImage(secondImage);
    expect(status.textContent).toBe('');
    expect(container.querySelector('img[aria-hidden="true"]')).toBeNull();

    fireEvent.input(screen.getByLabelText('title'), {
      target: { value: 'Broken pass' },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(imageTitle(container.querySelector('img[aria-hidden="true"]'))).toBe('Second pass');
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(status.textContent).toBe('Updating preview…');

    fireEvent.error(screen.getByRole('img'));
    expect(status.textContent).toBe('');
    expect(container.querySelector('img[aria-hidden="true"]')).toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('recovers cleanly when reverting text back to a previously loaded or failed URL', async () => {
    vi.useFakeTimers();
    const { container } = await renderEditor();
    const status = screen.getByRole('status');
    const titleInput = screen.getByLabelText<HTMLInputElement>('title');
    const initialTitle = titleInput.value;
    const initialSrc = screen.getByRole('img').getAttribute('src');

    await loadImage(screen.getByRole('img'));

    fireEvent.input(titleInput, { target: { value: 'Temporary failure' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.input(titleInput, { target: { value: initialTitle } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(container.querySelector('img[aria-hidden="true"]')).toBeNull();
    expect(screen.getByRole('img').getAttribute('src')).toBe(initialSrc);
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(status.textContent).toBe('Loading preview…');
    await loadImage(screen.getByRole('img'));
    expect(status.textContent).toBe('');

    fireEvent.input(titleInput, { target: { value: 'Cached revert failure' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('alert')).toBeTruthy();

    completeSpy.mockReturnValue(true);
    const naturalWidthSpy = vi
      .spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get')
      .mockReturnValue(1200);
    fireEvent.input(titleInput, { target: { value: initialTitle } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(status.textContent).toBe('');
    completeSpy.mockReturnValue(false);
    naturalWidthSpy.mockRestore();

    fireEvent.input(titleInput, { target: { value: 'Updated title' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    await loadImage(screen.getByRole('img'));

    fireEvent.input(titleInput, { target: { value: initialTitle } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(imageTitle(container.querySelector('img[aria-hidden="true"]'))).toBe('Updated title');
    await loadImage(screen.getByRole('img'));
    expect(status.textContent).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(container.querySelector('img[aria-hidden="true"]')).toBeNull();

    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.input(titleInput, { target: { value: 'Clean middle state' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    await loadImage(screen.getByRole('img'));
    fireEvent.input(titleInput, { target: { value: initialTitle } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    await loadImage(screen.getByRole('img'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(status.textContent).toBe('');
  });

  it('shows the error alert immediately when the initial image already failed before hydration', async () => {
    vi.useFakeTimers();
    completeSpy.mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);

    await renderEditor();

    expect(screen.getByRole('alert')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('does not resurrect a pre-error preview backdrop on a later edit to a different URL', async () => {
    vi.useFakeTimers();
    const { container } = await renderEditor();
    const titleInput = screen.getByLabelText('title');
    const status = screen.getByRole('status');

    await loadImage(screen.getByRole('img'));

    fireEvent.input(titleInput, { target: { value: 'First good' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    await loadImage(screen.getByRole('img'));

    fireEvent.input(titleInput, { target: { value: 'Second fail' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();

    fireEvent.input(titleInput, { target: { value: 'Third slow' } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(container.querySelector('img[aria-hidden="true"]')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(status.textContent).toBe('Loading preview…');
  });

  it('shows live character limit indicators and links to the registry component', async () => {
    await renderEditor();

    const registryLink = screen.getByRole('link', {
      name: 'Character limit indicator',
    });
    expect(registryLink.getAttribute('href')).toBe('/registry#character-limit-indicator');

    const titleInput = screen.getByLabelText<HTMLInputElement>('title');
    expect(
      screen.getByRole('button', {
        name: `used ${String(titleInput.value.length)} of 80 allowed characters`,
      })
    ).toBeTruthy();

    fireEvent.input(titleInput, { target: { value: 'a'.repeat(80) } });
    const fullIndicator = screen.getByRole('button', {
      name: 'used 80 of 80 allowed characters',
    });
    expect(fullIndicator.dataset['state']).toBe('full');

    fireEvent.input(titleInput, { target: { value: '' } });
    expect(
      screen.queryByRole('button', {
        name: /of 80 allowed characters/u,
      })
    ).toBeNull();
  });
});
