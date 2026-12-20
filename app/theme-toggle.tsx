'use client';

import { Moon02Icon, SunMediumIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ColorSchemeValue } from '@ui-sdk/core';
import { createColorScheme, createLocalStorage } from '@ui-sdk/core';
import { Preferences, usePreference } from '@ui-sdk/react/preferences';
import { useShortcut } from '@ui-sdk/react/shortcuts';
import { useEffect, useRef } from 'react';

import { Button, iconButtonClassName } from '@/components/ui/button';
import { play } from '@/lib/sounds';

import { site } from './site-data';

const colorScheme = createColorScheme({
  global: true,
  storage: createLocalStorage('theme'),
});

const canAnimateTheme = () =>
  typeof document.startViewTransition === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let maskPreloaded = false;

const preloadThemeTransitionMask = () => {
  if (maskPreloaded || !canAnimateTheme()) {
    return;
  }

  maskPreloaded = true;
  const image = new Image();
  image.addEventListener(
    'error',
    () => {
      maskPreloaded = false;
    },
    { once: true }
  );
  image.src = '/theme-toggle.gif';
};

const ThemePreferences = () => <Preferences preferences={[colorScheme]} />;

const ThemeToggle = () => {
  const { resolved } = usePreference(colorScheme);
  const pending = useRef<{ value: ColorSchemeValue } | null>(null);
  const transitionId = useRef(0);

  // The viewport meta tags are media-based; keep their content in sync with
  // the resolved theme so the browser chrome follows manual switches too.
  useEffect(() => {
    if (resolved === 'unknown') {
      return;
    }

    const color = site.themeColor[resolved];

    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', color);
    }
  }, [resolved]);

  const toggle = () => {
    const { system, value } = colorScheme.get();
    const current = pending.current?.value ?? value;
    const active = current === 'system' ? system : current;
    const target = active === 'dark' ? 'light' : 'dark';
    const next = { value: target === system ? 'system' : target } as const;
    pending.current = next;
    const apply = () => {
      if (pending.current === next) {
        pending.current = null;
        colorScheme.set(next.value);
      }
    };
    if (canAnimateTheme()) {
      const id = transitionId.current + 1;
      transitionId.current = id;
      document.documentElement.dataset['themeTransition'] = '';
      const transition = document.startViewTransition(apply);
      void transition.ready.catch(() => null);
      void transition.finished
        .catch(() => null)
        .finally(() => {
          if (transitionId.current === id) {
            delete document.documentElement.dataset['themeTransition'];
          }
        });
    } else {
      apply();
    }
  };

  useShortcut('d', () => {
    play('toggle');
    toggle();
  });

  return (
    <Button
      aria-keyshortcuts='d'
      aria-label='toggle theme'
      title='toggle theme'
      data-cuelume-toggle=''
      onClick={toggle}
      onFocus={preloadThemeTransitionMask}
      onPointerEnter={preloadThemeTransitionMask}
      className={iconButtonClassName}
    >
      <HugeiconsIcon
        aria-hidden='true'
        className='size-[16px] shrink-0 dark:hidden'
        icon={Moon02Icon}
        strokeWidth={2}
      />
      <HugeiconsIcon
        aria-hidden='true'
        className='hidden size-[16px] shrink-0 dark:block'
        icon={SunMediumIcon}
        strokeWidth={2}
      />
    </Button>
  );
};

export { colorScheme, ThemePreferences, ThemeToggle };
