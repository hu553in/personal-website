import { copyFile, mkdir, mkdtempDisposable } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { $ } from 'bun';

const root = join(import.meta.dir, '..');
const output = join(root, 'app/_og/fonts');
const tools = ['uv', 'tool', 'run', '--exclude-newer', '3d', '--from', 'fonttools[woff]'];
await using work = await mkdtempDisposable(join(tmpdir(), 'og-fonts-'));

async function buildFont(source: string, name: string) {
  const input = join(root, 'public/fonts', `${source}.woff2`);
  const ttf = join(work.path, `${name}.ttf`);
  const woff = join(work.path, `${name}.woff`);
  await $`${tools} fonttools ttLib.woff2 decompress ${input} --output-file ${ttf}`;
  const options = [
    '--glyphs=*',
    '--flavor=woff',
    '--with-zopfli',
    '--no-recalc-timestamp',
    '--canonical-order',
  ];
  await $`${tools} pyftsubset ${ttf} ${options} --output-file=${woff}`;
  return `${name}.woff`;
}

const files = [
  await buildFont('Exposure-205TF-EXPO-10', 'exposure'),
  await buildFont('OpenRunde-Medium', 'open-runde'),
];
await mkdir(output, { recursive: true });
await Promise.all(files.map(file => copyFile(join(work.path, file), join(output, file))));
