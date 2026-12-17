import { site } from "../site-data";
import type { DocumentationParagraph } from "./documentation-primitives";

const theming = {
  active: "--comet-progress-active",
  empty: "--comet-progress-empty",
} as const;

const cometProgressDocumentation = {
  description:
    "An accessible grid progress bar with a fading, randomized comet tail.",
  details: [
    "Customize the filled and empty cells with ",
    { code: theming.active },
    " and ",
    { code: theming.empty },
    ".",
  ] satisfies DocumentationParagraph,
  id: "comet-progress",
  installCommand:
    "npx shadcn@latest add https://hu553in.dev/r/comet-progress.json",
  sourceHref: `${site.repository}/blob/main/registry/default/ui/comet-progress.tsx`,
  theming,
  title: "Comet progress",
  usage: `'use client';

import { CometProgress } from '@/components/ui/comet-progress';

<CometProgress
  /* Required accessible name; aria-labelledby also works. */
  aria-label="Progress"
  /* Clamped to min/max; endpoints update immediately. */
  value={42}
  /* Optional bounds; invalid max defaults to min + 100. */
  min={0}
  max={100}
  /*
   * "auto" pauses offscreen; "manual" lets you supply each frame.
   * Reduced motion shows a static tail in "auto" and a
   * proportional grid in "manual".
   */
  motion="auto"
  /* Optional aria-valuetext formatter; defaults to a rounded %. */
  getValueText={(value, _min, max) => \`\${value} / \${max}\`}
  /*
   * Fires once when the animation reaches max (or immediately
   * in manual mode / reduced motion). Lower value to rearm.
   */
  onAnimationComplete={() => {}}
/>;`,
} as const;

export { cometProgressDocumentation };
