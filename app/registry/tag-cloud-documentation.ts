import { site } from '../site-data';
import type { DocumentationParagraph } from './documentation-primitives';

const tagCloudDocumentation = {
  description:
    'An elliptical monospace tag cloud with a proximity hover lens and accessible category filters.',
  details: [
    'Use the arrow keys to preview categories and Escape to clear the filter; a single group disables filters while keeping the hover lens. The layout adapts to word lengths, weights, and container width.',
  ] satisfies DocumentationParagraph,
  id: 'tag-cloud',
  installCommand: 'npx shadcn@latest add https://hu553in.dev/r/tag-cloud.json',
  sourceHref: `${site.repository}/blob/main/registry/default/ui/tag-cloud.tsx`,
  title: 'Tag cloud',
  usage: `'use client';

import { TagCloud } from '@/components/ui/tag-cloud';

const groups = [
  {
    label: 'runtime',
    items: [
      { name: 'TypeScript', weight: 4 },
      { name: 'React', weight: 3 },
      { name: 'Node.js', weight: 2 },
    ],
  },
  {
    label: 'styling',
    items: [
      { name: 'Tailwind CSS', weight: 4 },
      { name: 'Container queries', weight: 2 },
      { name: 'View Transitions', weight: 1 },
    ],
  },
] as const;

<TagCloud
  /* One group renders a static cloud; two or more add filters. */
  groups={groups}
  /* Optional controlled value or defaultValue; null shows all. */
  defaultValue={null}
  /* Accessible name for the category filter group. */
  filterLabel="filter tags by category"
  /* Fires synchronously on clicks and Escape resets. */
  onValueChange={(_category) => {}}
/>;`,
} as const;

export { tagCloudDocumentation };
