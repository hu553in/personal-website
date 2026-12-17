import type {
  AsciiFullBackground,
  AsciiMode,
} from "@/registry/default/ui/ascii-media";

import { site } from "../site-data";
import type { DocumentationParagraph } from "./documentation-primitives";

type AsciiMediaVariantKey = `${AsciiMode}:${AsciiFullBackground}`;

const getAsciiMediaVariantKey = (
  mode: AsciiMode,
  fullBackground: AsciiFullBackground
): AsciiMediaVariantKey => `${mode}:${fullBackground}`;

const formatAsciiMediaUsage = (
  mode: AsciiMode = "adaptive",
  fullBackground: AsciiFullBackground = "same"
) => `'use client';

import { AsciiMedia } from '@/components/ui/ascii-media';

<AsciiMedia
  /* Hover cells: "adaptive" (tinted tiles) or "no-box" (glyphs). */
  mode="${mode}"
  /* Full-frame backdrop: "same" (matches mode) or "dark". */
  fullBackground="${fullBackground}"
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
  /* Optional initial pinned state and synchronous toggle callback. */
  defaultPinned={false}
  onPinnedChange={(_pinned) => {}}
/>;`;

const theming = {
  background: "--ascii-media-background",
  defaultBackground: "#060608",
} as const;

const asciiMediaDocumentation = {
  description:
    "An image and video frame with a whole-cell ASCII hover trail, cellular reveal wave, and full-frame toggle.",
  details: [
    "Use same-origin media so the 2D canvas can sample pixels. Glyphs inherit ",
    { code: "font-mono" },
    ", and ",
    { code: theming.background },
    " sets the dark backdrop (defaults to ",
    { code: theming.defaultBackground },
    "). Reduced motion disables the hover trail and snaps straight to a static ASCII frame.",
  ] satisfies DocumentationParagraph,
  id: "ascii-media",
  installCommand:
    "npx shadcn@latest add https://hu553in.dev/r/ascii-media.json",
  sourceHref: `${site.repository}/blob/main/registry/default/ui/ascii-media.tsx`,
  theming,
  title: "ASCII media",
  usage: formatAsciiMediaUsage(),
} as const;

export {
  asciiMediaDocumentation,
  formatAsciiMediaUsage,
  getAsciiMediaVariantKey,
};
export type { AsciiMediaVariantKey };
