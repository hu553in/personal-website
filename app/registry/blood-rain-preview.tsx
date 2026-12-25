'use client';

import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { BloodRain } from '@/registry/default/ui/blood-rain';

import type { BloodRainPresetKey } from './blood-rain-documentation';
import {
  bloodRainDocumentation,
  bloodRainPresetKeys,
  bloodRainPresets,
} from './blood-rain-documentation';
import { ComponentCodeTabs } from './component-code-tabs';

const viewportSafeZoneWidth = 664;
const forcedColorsQuery = '(forced-colors: active)';
const subscribeForcedColors = (notify: () => void) => {
  const query = window.matchMedia(forcedColorsQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const getForcedColorsSnapshot = () => window.matchMedia(forcedColorsQuery).matches;
const useForcedColors = () =>
  useSyncExternalStore(subscribeForcedColors, getForcedColorsSnapshot, () => false);

interface BloodRainPreviewProps {
  installBlock: React.ReactNode;
  usageBlocks: Readonly<Record<BloodRainPresetKey, React.ReactNode>>;
}

const BloodRainPreview = ({ installBlock, usageBlocks }: Readonly<BloodRainPreviewProps>) => {
  const reducedMotion = useReducedMotion(false);
  const forcedColors = useForcedColors();
  const disabled = reducedMotion || forcedColors;
  const [preset, setPreset] = useState<BloodRainPresetKey>('contained');
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLButtonElement>(null);
  const activePreset = bloodRainPresets[preset];

  if (disabled && (hovered || pinned)) {
    setHovered(false);
    setPinned(false);
  }

  const active = !disabled && (hovered || pinned);

  const dismiss = useCallback(() => {
    setHovered(false);
    setPinned(false);
  }, []);

  useEffect(() => {
    if (!active) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !event.isComposing &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        dismiss();
      }
    };

    const handleOutsidePointerDown = (event: Event) => {
      if (event.target instanceof Node && previewRef.current?.contains(event.target) === true) {
        return;
      }
      dismiss();
    };

    const handleScroll = () => {
      if (!pinned && stageRef.current?.matches(':hover') !== true) {
        setHovered(false);
      }
    };

    const handleBlur = () => {
      if (!pinned) {
        setHovered(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        dismiss();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [active, dismiss, pinned]);

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-col gap-3' ref={previewRef}>
        <Toggle
          aria-label='Blood rain preview'
          className='group relative isolate flex h-[120px] w-full touch-manipulation items-center justify-center overflow-hidden rounded-md border border-black/10 disabled:cursor-default dark:border-white/10'
          data-cuelume-tap=''
          disabled={disabled}
          onPointerCancel={() => setHovered(false)}
          onPointerEnter={event => {
            if (!disabled && event.pointerType === 'mouse') {
              setHovered(true);
            }
          }}
          onPointerLeave={event => {
            if (event.pointerType === 'mouse') {
              setHovered(false);
            }
          }}
          onPressedChange={nextPinned => {
            setPinned(nextPinned);
            if (!nextPinned) {
              setHovered(false);
            }
          }}
          pressed={pinned}
          ref={stageRef}
        >
          <BloodRain
            active={active}
            placement={activePreset.placement}
            safeZoneWidth={activePreset.placement === 'viewport' ? viewportSafeZoneWidth : 0}
          />

          <span
            aria-hidden='true'
            className='pointer-events-none relative z-10 rounded-sm bg-background/90 px-2 py-0.5 text-center mono-meta backdrop-blur-xs select-none group-enabled:group-hover:text-foreground group-data-pressed:text-foreground motion-safe:transition-[color]'
          >
            {reducedMotion ? (
              'disabled under reduced motion'
            ) : forcedColors ? (
              'disabled in forced colors'
            ) : pinned ? (
              <>
                <span className='hidden [@media(hover:hover)_and_(pointer:fine)]:inline'>
                  click to stop
                </span>
                <span className='inline [@media(hover:hover)_and_(pointer:fine)]:hidden'>
                  tap to stop
                </span>
              </>
            ) : hovered ? (
              'click to pin'
            ) : (
              <>
                <span className='hidden [@media(hover:hover)_and_(pointer:fine)]:inline'>
                  hover me
                </span>
                <span className='inline [@media(hover:hover)_and_(pointer:fine)]:hidden'>
                  tap me
                </span>
              </>
            )}
          </span>
        </Toggle>

        <ToggleGroup
          aria-label='Blood rain preview presets'
          onValueChange={([nextPreset]) => {
            if (nextPreset) {
              setPreset(nextPreset);
            }
          }}
          value={[preset]}
        >
          {bloodRainPresetKeys.map(key => (
            <ToggleGroupItem key={key} data-cuelume-select='' value={key}>
              {bloodRainPresets[key].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <ComponentCodeTabs
        installBlock={installBlock}
        sourceHref={bloodRainDocumentation.sourceHref}
        title={bloodRainDocumentation.title}
        usageBlock={<Fragment key={preset}>{usageBlocks[preset]}</Fragment>}
      />
    </div>
  );
};

export { BloodRainPreview };
