import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { sounds } from '@/lib/sounds';

import { SoundToggle } from './sound-toggle';

const audio = vi.hoisted(() => ({
  bind: vi.fn(),
  play: vi.fn(),
  setEnabled: vi.fn(),
  setVolume: vi.fn(),
  unlock: vi.fn(() => Promise.resolve(true)),
}));

// oxlint-disable-next-line typescript/no-floating-promises -- Bun hoists bare vi.mock() calls above imports; void or await breaks hoisting.
vi.mock(import('cuelume'), () => audio);

describe('interface sounds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sounds.set('false');
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('starts silent, saves the choice and mutes without a cue', () => {
    render(<SoundToggle />);
    const toggle = screen.getByRole('button', { name: 'interface sounds' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(audio.play).not.toHaveBeenCalled();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem('interface-sounds')).toBe('true');
    expect(audio.setEnabled).toHaveBeenLastCalledWith(true);
    expect(audio.unlock).toHaveBeenCalledOnce();
    expect(audio.play).toHaveBeenCalledExactlyOnceWith('toggle');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(window.localStorage.getItem('interface-sounds')).toBe('false');
    expect(audio.setEnabled).toHaveBeenLastCalledWith(false);
    expect(audio.unlock).toHaveBeenCalledOnce();
    expect(audio.play).toHaveBeenCalledOnce();
  });

  it('restores a saved choice without playing a sound', () => {
    window.localStorage.setItem('interface-sounds', 'true');
    render(<SoundToggle />);
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
    expect(audio.setEnabled).toHaveBeenLastCalledWith(true);
    expect(audio.play).not.toHaveBeenCalled();
  });

  it('follows preference changes from another tab', () => {
    render(<SoundToggle />);
    act(() => {
      window.localStorage.setItem('interface-sounds', 'true');
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'interface-sounds',
          newValue: 'true',
          storageArea: localStorage,
        })
      );
    });
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
    expect(audio.setEnabled).toHaveBeenLastCalledWith(true);
    expect(audio.play).not.toHaveBeenCalled();
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    });
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
    expect(audio.setEnabled).toHaveBeenLastCalledWith(false);
  });

  it('remains usable when storage is blocked', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    render(<SoundToggle />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
    expect(audio.setEnabled).toHaveBeenLastCalledWith(true);
  });
});
