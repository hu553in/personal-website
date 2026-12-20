import { afterEach, describe, expect, it, vi } from 'bun:test';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import * as sounds from '@/lib/sounds';

import { skills } from './profile-data';
import { SkillsCloud } from './skills-cloud';

const button = (name: string) => screen.getByRole('button', { name });

describe(SkillsCloud, () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('switches the pinned category from either a skill or a filter and clears on repeat', () => {
    render(<SkillsCloud groups={skills} />);
    fireEvent.click(button('Go, backend'));
    expect(button('backend').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(button('frontend'));
    expect(button('Go, backend').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button('React, frontend'));
    expect(button('all').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(button('backend'));
    fireEvent.click(button('all'));
    expect(button('backend').getAttribute('aria-pressed')).toBe('false');
  });

  it('preserves cuelume sound attributes and plays select back when Escape clears a pinned category', () => {
    const playSpy = vi.spyOn(sounds, 'play').mockImplementation(() => {});
    render(<SkillsCloud groups={skills} />);

    expect(button('Go, backend').dataset['cuelumeSelect']).toBe('');
    expect(button('backend').dataset['cuelumeSelect']).toBe('');

    fireEvent.click(button('backend'));
    expect(button('backend').getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(button('all').getAttribute('aria-pressed')).toBe('true');
    expect(playSpy).toHaveBeenCalledWith('select', { direction: 'back' });

    playSpy.mockClear();
    fireEvent.click(button('frontend'));
    const frontend = button('frontend');
    act(() => {
      frontend.focus();
    });
    fireEvent.keyDown(frontend, { key: 'Escape' });
    expect(button('all').getAttribute('aria-pressed')).toBe('true');
    expect(playSpy).toHaveBeenCalledOnce();
    expect(playSpy).toHaveBeenCalledWith('select', { direction: 'back' });

    playSpy.mockClear();
    fireEvent.pointerEnter(button('Go, backend'), { pointerType: 'mouse' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(playSpy).not.toHaveBeenCalled();
  });
});
