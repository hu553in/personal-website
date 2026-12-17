import { site } from "../site-data";
import type { DocumentationParagraph } from "./documentation-primitives";

const theming = {
  active: "--character-limit-active",
  limit: "--character-limit-limit",
  track: "--character-limit-track",
} as const;

const characterLimitIndicatorDocumentation = {
  description:
    "A compact circular character-limit ring that hides when empty, turns destructive at capacity, and reveals the exact count on hover, tap, or keyboard activation.",
  details: [
    "Still interactive inside a disabled fieldset. Customize its colors with ",
    { code: theming.track },
    ", ",
    { code: theming.active },
    ", and ",
    { code: theming.limit },
    ".",
  ] satisfies DocumentationParagraph,
  id: "character-limit-indicator",
  installCommand:
    "npx shadcn@latest add https://hu553in.dev/r/character-limit-indicator.json",
  sourceHref: `${site.repository}/blob/main/registry/default/ui/character-limit-indicator.tsx`,
  theming,
  title: "Character limit indicator",
  usage: `'use client';

import { useState } from 'react';

import {
  CharacterLimitIndicator,
} from '@/components/ui/character-limit-indicator';

const maxLength = 120;

export function TitleField() {
  const [value, setValue] = useState('');

  return (
    <div className="relative">
      <input
        aria-label="Title"
        className="block w-full pr-[36px]"
        maxLength={maxLength}
        onChange={(event) => setValue(event.currentTarget.value)}
        value={value}
      />
      <CharacterLimitIndicator
        className="absolute top-1/2 right-[4px] -translate-y-1/2"
        currentLength={value.length}
        maxLength={maxLength}
        /* Optional formatter for tooltip and assistive tech. */
        formatLabel={(current, max) => \`\${current} / \${max}\`}
      />
    </div>
  );
}`,
} as const;

export { characterLimitIndicatorDocumentation };
