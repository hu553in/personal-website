import type { BloodRainPlacement } from '@/registry/default/ui/blood-rain';

import { site } from '../site-data';
import type { DocumentationParagraph } from './documentation-primitives';

const bloodRainPresets = {
  contained: {
    label: 'contained',
    placement: 'contained',
  },
  viewport: {
    label: 'viewport',
    placement: 'viewport',
  },
} as const satisfies Readonly<
  Record<
    string,
    Readonly<{
      label: string;
      placement: BloodRainPlacement;
    }>
  >
>;

type BloodRainPresetKey = keyof typeof bloodRainPresets;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Object.keys returns the exact own keys of bloodRainPresets.
const bloodRainPresetKeys = Object.keys(bloodRainPresets) as readonly BloodRainPresetKey[];

const formatBloodRainUsage = (presetKey: BloodRainPresetKey = 'contained') => {
  if (presetKey === 'viewport') {
    return `'use client';

import { useState } from 'react';

import { BloodRain } from '@/components/ui/blood-rain';

export function BackdropTrigger() {
  const [active, setActive] = useState(false);

  return (
    <>
      <BloodRain
        /* Portals at z-0; keep page content at z-10. */
        placement="viewport"
        /* Optional centered column width (px) to soften trails. */
        safeZoneWidth={664}
        /* Optional: "auto" | "light" | "dark". */
        theme="auto"
        /* Turn false to fade out and unmount the body portal. */
        active={active}
      />
      <div
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
      >
        Hover me
      </div>
    </>
  );
}`;
  }

  return `'use client';

import { useState } from 'react';

import { BloodRain } from '@/components/ui/blood-rain';

export function ContainedCard() {
  const [active, setActive] = useState(false);

  return (
    <div
      className="relative h-32 overflow-hidden rounded-md border"
      onPointerEnter={() => setActive(true)}
      onPointerLeave={() => setActive(false)}
    >
      <BloodRain
        /* "contained" fills parent; "viewport" portals at z-0. */
        placement="contained"
        /* Optional: "auto" | "light" | "dark". */
        theme="auto"
        /* Set false to fade out smoothly; defaults to true. */
        active={active}
      />
    </div>
  );
}`;
};

const theming = {
  color: '--blood-rain-color',
  depth: '--blood-rain-depth',
} as const;

const bloodRainDocumentation = {
  description:
    'A canvas overlay of viscous blood trails with branching drips and smooth fade-out for containers or full-viewport backdrops.',
  details: [
    'Pauses offscreen and on hidden tabs, unmounts the viewport portal on idle, and follows light and dark themes automatically. Set ',
    { code: 'safeZoneWidth' },
    ' in viewport mode to soften trails over a centered column, and customize the liquid with ',
    { code: theming.color },
    ' and ',
    { code: theming.depth },
    '. Reduced motion and forced colors disable the canvas.',
  ] satisfies DocumentationParagraph,
  id: 'blood-rain',
  installCommand: 'npx shadcn@latest add https://hu553in.dev/r/blood-rain.json',
  sourceHref: `${site.repository}/blob/main/registry/default/ui/blood-rain.tsx`,
  theming,
  title: 'Blood rain',
  usage: formatBloodRainUsage(),
} as const;

export { bloodRainDocumentation, bloodRainPresetKeys, bloodRainPresets, formatBloodRainUsage };
export type { BloodRainPresetKey };
