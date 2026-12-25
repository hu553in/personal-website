import { describe, expect, it } from 'bun:test';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { site } from '../site-data';
import { asciiMediaDocumentation } from './ascii-media-documentation';
import { bloodRainDocumentation } from './blood-rain-documentation';
import { characterLimitIndicatorDocumentation } from './character-limit-indicator-documentation';
import { cometProgressDocumentation } from './comet-progress-documentation';
import { tagCloudDocumentation } from './tag-cloud-documentation';

interface RegistryManifestFile {
  path: string;
  type: string;
}

const registryManifest = JSON.parse(
  readFileSync(path.join(process.cwd(), 'registry.json'), 'utf-8')
) as {
  items: {
    description?: string;
    files?: readonly RegistryManifestFile[];
    name: string;
    registryDependencies?: string[];
    title?: string;
  }[];
};

const documentedItems = [
  cometProgressDocumentation,
  tagCloudDocumentation,
  asciiMediaDocumentation,
  characterLimitIndicatorDocumentation,
  bloodRainDocumentation,
] as const;

const expectedFilesByItem: Readonly<
  Record<(typeof documentedItems)[number]['id'], readonly RegistryManifestFile[]>
> = {
  'ascii-media': [
    { path: 'registry/default/ui/ascii-media.tsx', type: 'registry:ui' },
    { path: 'lib/ascii-media-controller.ts', type: 'registry:lib' },
    { path: 'lib/ascii-media-runtime.ts', type: 'registry:lib' },
    { path: 'lib/ascii-media-renderer.ts', type: 'registry:lib' },
    { path: 'hooks/use-reduced-motion.ts', type: 'registry:hook' },
  ],
  'blood-rain': [
    { path: 'registry/default/ui/blood-rain.tsx', type: 'registry:ui' },
    { path: 'lib/blood-rain-engine.ts', type: 'registry:lib' },
    { path: 'hooks/use-reduced-motion.ts', type: 'registry:hook' },
  ],
  'character-limit-indicator': [
    {
      path: 'registry/default/ui/character-limit-indicator.tsx',
      type: 'registry:ui',
    },
  ],
  'comet-progress': [
    { path: 'registry/default/ui/comet-progress.tsx', type: 'registry:ui' },
    { path: 'hooks/use-reduced-motion.ts', type: 'registry:hook' },
  ],
  'tag-cloud': [
    { path: 'registry/default/ui/tag-cloud.tsx', type: 'registry:ui' },
    { path: 'lib/tag-cloud-layout.ts', type: 'registry:lib' },
    { path: 'hooks/use-reduced-motion.ts', type: 'registry:hook' },
  ],
};

describe('registry content', () => {
  it('keeps the registry manifest and required files aligned with every component documentation entry', () => {
    expect(registryManifest.items).toHaveLength(documentedItems.length);

    for (const documentation of documentedItems) {
      const manifestItem = registryManifest.items.find(item => item.name === documentation.id);
      const expectedFiles = expectedFilesByItem[documentation.id];

      expect(manifestItem).toMatchObject({
        description: documentation.description,
        registryDependencies: ['utils'],
        title: documentation.title,
      });
      expect(manifestItem?.files).toStrictEqual(expectedFiles);

      for (const file of expectedFiles) {
        expect(statSync(path.join(process.cwd(), file.path)).isFile()).toBeTruthy();
      }

      expect<string>(documentation.sourceHref).toBe(
        `${site.repository}/blob/main/${expectedFiles[0]?.path}`
      );
    }
  });
});
