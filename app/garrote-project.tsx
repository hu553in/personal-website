'use client';

import type { ComponentProps } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { MetaLine } from '@/components/meta-line';
import { BloodRain } from '@/registry/default/ui/blood-rain';

const hoverIntentMs = 110;
const viewportSafeZoneWidth = 664;

const supportsFineHover = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const GarroteMark = ({ className }: Readonly<{ className?: string }>) => (
  <svg aria-hidden='true' className={className} fill='none' viewBox='5 6 66 52'>
    <path d='M11 11L19 53' stroke='currentColor' strokeLinecap='square' strokeWidth='6.5' />
    <path d='M65 11L57 53' stroke='currentColor' strokeLinecap='square' strokeWidth='6.5' />
    <path d='M15.5 32H25.5' stroke='currentColor' strokeLinecap='square' strokeWidth='3.6' />
    <path d='M50.5 32H60.5' stroke='currentColor' strokeLinecap='square' strokeWidth='3.6' />
    <circle cx='38' cy='32' r='13.5' stroke='currentColor' strokeWidth='3.8' />
    <path
      d='M27.5 23.5L48.5 40.5'
      opacity='0.72'
      stroke='currentColor'
      strokeLinecap='square'
      strokeWidth='2.4'
    />
    <circle cx='38' cy='32' fill='currentColor' r='3.2' />
  </svg>
);

const GarroteInkDefs = () => (
  <svg
    aria-hidden='true'
    className='pointer-events-none absolute size-0 overflow-hidden'
    height='0'
    width='0'
  >
    <defs>
      <filter
        colorInterpolationFilters='sRGB'
        height='112%'
        id='garrote-ink'
        width='112%'
        x='-6%'
        y='-6%'
      >
        <feTurbulence
          baseFrequency='0.025 0.0325'
          numOctaves={2}
          result='noise'
          seed={3}
          type='fractalNoise'
        />
        <feDisplacementMap
          in='SourceGraphic'
          in2='noise'
          scale={1.7}
          xChannelSelector='R'
          yChannelSelector='G'
        />
      </filter>
      <filter
        colorInterpolationFilters='sRGB'
        height='150%'
        id='garrote-stamp'
        width='124%'
        x='-12%'
        y='-25%'
      >
        <feTurbulence
          baseFrequency='0.055 0.085'
          numOctaves={2}
          result='noise'
          seed={7}
          type='fractalNoise'
        />
        <feDisplacementMap
          in='SourceGraphic'
          in2='noise'
          scale={3.1}
          xChannelSelector='R'
          yChannelSelector='G'
        />
      </filter>
    </defs>
  </svg>
);

const GarroteProject = ({
  children,
  metaItems,
  name,
}: Readonly<{
  children: React.ReactNode;
  metaItems: ComponentProps<typeof MetaLine>['items'];
  name: string;
}>) => {
  const [raining, setRaining] = useState(false);
  const plateRef = useRef<HTMLDivElement>(null);
  const intentTimerRef = useRef<number | null>(null);

  const clearIntentTimer = useCallback(() => {
    if (intentTimerRef.current !== null) {
      window.clearTimeout(intentTimerRef.current);
      intentTimerRef.current = null;
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    clearIntentTimer();
    setRaining(false);
  }, [clearIntentTimer]);

  useEffect(() => clearIntentTimer, [clearIntentTimer]);

  useEffect(() => {
    if (!raining) {
      return;
    }

    const handleScroll = () => {
      if (plateRef.current?.matches(':hover') !== true) {
        handlePointerLeave();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        handlePointerLeave();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('blur', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [handlePointerLeave, raining]);

  const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || !supportsFineHover()) {
      return;
    }

    clearIntentTimer();
    intentTimerRef.current = window.setTimeout(() => {
      intentTimerRef.current = null;
      if (!document.hidden) {
        setRaining(true);
      }
    }, hoverIntentMs);
  };

  return (
    <>
      <BloodRain active={raining} placement='viewport' safeZoneWidth={viewportSafeZoneWidth} />

      <div
        className='garrote-plate relative isolate -mx-3.5 my-1.5 overflow-hidden px-[13px] pt-[19px] pb-4 sm:-mx-4 sm:px-[15px] sm:pt-[21px] sm:pb-[18px]'
        onPointerCancel={handlePointerLeave}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        ref={plateRef}
      >
        <GarroteInkDefs />

        <div aria-hidden='true' className='garrote-glow pointer-events-none absolute inset-0' />

        <svg
          aria-hidden='true'
          className='garrote-seep pointer-events-none absolute inset-x-0 top-0 h-[10px] w-full'
          preserveAspectRatio='none'
          viewBox='0 0 640 10'
        >
          <path
            d='M0 0H640V2.2L612 2.5L596 1.8L572 3.1L548 2.1L542 5.4L537 2.2L494 2.4L468 1.9L436 3.3L412 2L356 2.3L314 1.9L286 4.2L279 2.1L232 2.4L188 1.9L161 6.2L155 2.3L118 2.1L86 3.5L64 2L28 2.6L0 2.1Z'
            fill='currentColor'
          />
        </svg>

        <div
          aria-hidden='true'
          className='garrote-wire pointer-events-none absolute inset-x-0 top-0 h-[1.5px]'
        />
        <div
          aria-hidden='true'
          className='garrote-spine pointer-events-none absolute inset-y-0 left-0 w-[2.5px]'
        />

        <div aria-hidden='true' className='garrote-watermark pointer-events-none absolute'>
          <GarroteMark className='size-full' />
        </div>

        <div aria-hidden='true' className='garrote-grain pointer-events-none absolute inset-0' />

        <div className='relative z-10 flex flex-col gap-2.5'>
          <div className='flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2'>
            <div className='inline-flex items-center gap-2'>
              <GarroteMark className='garrote-emblem h-[22px] w-auto shrink-0 overflow-visible' />
              <h3 className='garrote-wordmark'>{name}</h3>
            </div>
            <MetaLine className='garrote-meta' items={metaItems} />
          </div>

          <div className='flex flex-col gap-2.5'>{children}</div>
        </div>
      </div>
    </>
  );
};

export { GarroteProject };
