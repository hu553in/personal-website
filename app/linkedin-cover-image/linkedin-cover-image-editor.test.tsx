import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { LinkedInCoverImageEditor } from './linkedin-cover-image-editor';

const audio = vi.hoisted(() => ({ play: vi.fn() }));
// oxlint-disable-next-line typescript/no-floating-promises -- Bun hoists bare vi.mock() calls above imports; void or await breaks hoisting.
vi.mock(import('@/lib/sounds'), () => audio);

const screenshotMock = vi.hoisted(() => ({
  domToPng: vi.fn<() => Promise<string>>(),
}));

// oxlint-disable-next-line typescript/no-floating-promises -- Bun hoists bare vi.mock() calls above imports; void or await breaks hoisting.
vi.mock(import('modern-screenshot'), () => ({
  domToPng: screenshotMock.domToPng,
}));

describe('LinkedIn cover image editor', () => {
  const downloads: HTMLAnchorElement[] = [];

  beforeEach(() => {
    downloads.length = 0;
    audio.play.mockClear();
    screenshotMock.domToPng.mockReset();
    screenshotMock.domToPng.mockResolvedValue('data:image/png;base64,cG5n');
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(new Blob(['font'], { type: 'font/woff2' }), {
            status: 200,
          })
        )
      )
    );
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: Promise.resolve() },
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function captureDownload(
      this: HTMLAnchorElement
    ) {
      downloads.push(this);
    });
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('updates every line of the cover as it is typed', () => {
    render(<LinkedInCoverImageEditor />);

    const edits = [
      ['role', 'Staff Engineer'],
      ['specialty', 'Infrastructure & Product'],
      ['expertise', 'Systems // Platforms'],
      ['stack', 'TypeScript, Go'],
      ['website', 'example.com'],
    ] as const;

    for (const [label, value] of edits) {
      fireEvent.input(screen.getByLabelText(label), { target: { value } });
      expect(screen.getByText(value)).toBeDefined();
    }
  });

  it('fits the 1584 by 396 cover image with a responsive SVG viewport', () => {
    render(<LinkedInCoverImageEditor />);
    const preview = screen.getByRole('figure', {
      name: 'LinkedIn cover image preview at 1584 by 396 pixels',
    });
    const viewport = preview.querySelector('svg');
    const coverImage = preview.querySelector('foreignObject > div');

    expect(viewport?.getAttribute('viewBox')).toBe('0 0 1584 396');
    expect(coverImage?.getAttribute('style')).toContain('height: 396px');
    expect(coverImage?.getAttribute('style')).toContain('width: 1584px');
    expect(viewport?.parentElement?.style.aspectRatio).toBe('1584 / 396');
  });

  it.each([
    {
      button: 'download 1x',
      filename: 'ruslan-khasanshin-linkedin-cover-image.png',
      scale: 1,
      status: 'Downloaded 1x PNG.',
    },
    {
      button: 'download 2x',
      filename: 'ruslan-khasanshin-linkedin-cover-image-2x.png',
      scale: 2,
      status: 'Downloaded 2x PNG.',
    },
  ] as const)('downloads the $scale× PNG', async exportCase => {
    render(<LinkedInCoverImageEditor />);

    fireEvent.click(screen.getByRole('button', { name: exportCase.button }));

    await screen.findByText(exportCase.status);

    expect(screenshotMock.domToPng).toHaveBeenCalledExactlyOnceWith(
      expect.any(HTMLDivElement),
      expect.objectContaining({
        backgroundColor: '#080808',
        height: 396,
        scale: exportCase.scale,
        style: {
          transform: 'none',
          transformOrigin: 'top left',
        },
        width: 1584,
      })
    );
    expect(downloads).toHaveLength(1);
    expect(downloads[0]?.download).toBe(exportCase.filename);
    expect(downloads[0]?.href).toBe('data:image/png;base64,cG5n');
    expect(audio.play).toHaveBeenCalledExactlyOnceWith('success');
  });

  it('disables both downloads while the PNG renders', async () => {
    const pendingExport = Promise.withResolvers<string>();

    screenshotMock.domToPng.mockReturnValueOnce(pendingExport.promise);
    render(<LinkedInCoverImageEditor />);

    const download1x = screen.getByRole('button', { name: 'download 1x' });
    const download2x = screen.getByRole('button', { name: 'download 2x' });

    download2x.focus();
    fireEvent.click(download2x);

    await screen.findByText('Preparing 2x PNG…');
    expect(audio.play).not.toHaveBeenCalled();
    expect(download1x.getAttribute('aria-disabled')).toBe('true');
    expect(download2x.getAttribute('aria-disabled')).toBe('true');
    expect(download1x.dataset['disabled']).toBe('');
    expect(download2x.dataset['disabled']).toBe('');
    expect(document.activeElement).toBe(download2x);
    fireEvent.click(download1x);
    fireEvent.click(download2x);
    expect(screenshotMock.domToPng).toHaveBeenCalledOnce();
    expect(screen.getByLabelText<HTMLInputElement>('role').disabled).toBeTruthy();

    await act(async () => {
      pendingExport.resolve('data:image/png;base64,cG5n');
      await pendingExport.promise;
    });

    await screen.findByText('Downloaded 2x PNG.');
    expect(audio.play).toHaveBeenCalledExactlyOnceWith('success');
    expect(download1x.getAttribute('aria-disabled')).toBeNull();
    expect(download2x.getAttribute('aria-disabled')).toBeNull();
    expect(download1x.dataset['disabled']).toBeUndefined();
    expect(download2x.dataset['disabled']).toBeUndefined();
    expect(document.activeElement).toBe(download2x);
    expect(screen.getByLabelText<HTMLInputElement>('role').disabled).toBeFalsy();
  });

  it('waits for fonts before rendering the PNG', async () => {
    const fontsReady = Promise.withResolvers<null>();
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { ready: fontsReady.promise },
    });
    render(<LinkedInCoverImageEditor />);
    fireEvent.click(screen.getByRole('button', { name: 'download 1x' }));
    await screen.findByText('Preparing 1x PNG…');
    expect(screenshotMock.domToPng).not.toHaveBeenCalled();
    await act(async () => {
      fontsReady.resolve(null);
      await fontsReady.promise;
    });
    await screen.findByText('Downloaded 1x PNG.');
    expect(screenshotMock.domToPng).toHaveBeenCalledOnce();
  });

  it('reports an export failure and lets the user retry', async () => {
    screenshotMock.domToPng.mockRejectedValueOnce(new Error('Render failed'));
    render(<LinkedInCoverImageEditor />);

    fireEvent.click(screen.getByRole('button', { name: 'download 1x' }));

    await expect(screen.findByText('Unable to download PNG. Try again.')).resolves.toBeDefined();
    expect(audio.play).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole('button', {
          name: 'download 1x',
        })
        .getAttribute('aria-disabled')
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'download 1x' }));

    await expect(screen.findByText('Downloaded 1x PNG.')).resolves.toBeDefined();
    expect(screenshotMock.domToPng).toHaveBeenCalledTimes(2);
  });

  it('shows live character limit indicators for all fields and links to the registry component', () => {
    render(<LinkedInCoverImageEditor />);

    const registryLink = screen.getByRole('link', {
      name: 'Character limit indicator',
    });
    expect(registryLink.getAttribute('href')).toBe('/registry#character-limit-indicator');

    expect(screen.getAllByRole('button', { name: /allowed characters/u })).toHaveLength(5);

    const roleInput = screen.getByLabelText<HTMLInputElement>('role');
    expect(
      screen.getByRole('button', {
        name: `used ${String(roleInput.value.length)} of 60 allowed characters`,
      })
    ).toBeTruthy();

    fireEvent.input(roleInput, { target: { value: 'a'.repeat(60) } });
    expect(
      screen.getByRole('button', {
        name: 'used 60 of 60 allowed characters',
      }).dataset['state']
    ).toBe('full');

    fireEvent.input(roleInput, { target: { value: '' } });
    expect(screen.getAllByRole('button', { name: /allowed characters/u })).toHaveLength(4);
  });
});
