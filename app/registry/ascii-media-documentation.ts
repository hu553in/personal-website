import type { AsciiFullBackground, AsciiMode } from '@/registry/default/ui/ascii-media';

import { site } from '../site-data';
import type { DocumentationParagraph } from './documentation-primitives';

const asciiMediaPresets = {
  adaptive: {
    fullBackground: 'same',
    label: 'adaptive',
    mode: 'adaptive',
  },
  'no-box': {
    fullBackground: 'same',
    label: 'no-box',
    mode: 'no-box',
  },
  dark: {
    fullBackground: 'dark',
    label: 'dark',
    mode: 'no-box',
  },
} as const satisfies Readonly<
  Record<
    string,
    Readonly<{
      fullBackground: AsciiFullBackground;
      label: string;
      mode: AsciiMode;
    }>
  >
>;

type AsciiMediaPresetKey = keyof typeof asciiMediaPresets;

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Object.keys returns the exact own keys of asciiMediaPresets.
const asciiMediaPresetKeys = Object.keys(asciiMediaPresets) as readonly AsciiMediaPresetKey[];

const formatAsciiMediaUsage = (presetKey: AsciiMediaPresetKey = 'adaptive') => {
  const { fullBackground, mode } = asciiMediaPresets[presetKey];

  return `'use client';

import { AsciiMedia } from '@/components/ui/ascii-media';

<AsciiMedia
  /* Hover cells: "adaptive" (tinted tiles) or "no-box" (glyphs). */
  mode="${mode}"
  /* Full-frame backdrop: "same" (matches mode) or "dark". */
  fullBackground="${fullBackground}"
  /* Omit defaultPinned to start on the original media with hover trail. */
  defaultPinned
  /* Same-origin image or poster; omit video for image-only mode. */
  src="/hero.webp"
  alt="Animated scene"
  width={832}
  height={464}
  /* Optional same-origin video URL or ordered fallback sources. */
  video={[
    { src: '/hero.webm', type: 'video/webm' },
    { src: '/hero.mp4', type: 'video/mp4' },
  ]}
/>;`;
};

const theming = {
  background: '--ascii-media-background',
  defaultBackground: '#060608',
} as const;

const asciiMediaDocumentation = {
  description:
    'An image and video frame with a whole-cell ASCII hover trail, cellular reveal wave, and full-frame toggle.',
  details: [
    'Use same-origin media so the 2D canvas can sample pixels. Glyphs inherit ',
    { code: 'font-mono' },
    ', and ',
    { code: theming.background },
    ' sets the dark backdrop (defaults to ',
    { code: theming.defaultBackground },
    '). Reduced motion disables the hover trail and snaps straight to a static ASCII frame.',
  ] satisfies DocumentationParagraph,
  id: 'ascii-media',
  installCommand: 'npx shadcn@latest add https://hu553in.dev/r/ascii-media.json',
  sourceHref: `${site.repository}/blob/main/registry/default/ui/ascii-media.tsx`,
  theming,
  title: 'ASCII media',
  usage: formatAsciiMediaUsage(),
} as const;

export { asciiMediaDocumentation, asciiMediaPresetKeys, asciiMediaPresets, formatAsciiMediaUsage };
export type { AsciiMediaPresetKey };
