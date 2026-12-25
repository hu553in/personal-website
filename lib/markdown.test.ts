// @vitest-environment node
import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { GET as getProfileMarkdown } from '@/app/index.md/route';
import { GET as getLlmsFull } from '@/app/llms-full.txt/route';
import { GET as getLlmsIndex } from '@/app/llms.txt/route';
import type { RichText } from '@/app/profile-data';
import { featuredProjects, projectGroups } from '@/app/profile-data';
import { GET as getRegistryMarkdown } from '@/app/registry.md/route';
import { asciiMediaDocumentation } from '@/app/registry/ascii-media-documentation';
import { bloodRainDocumentation } from '@/app/registry/blood-rain-documentation';
import { characterLimitIndicatorDocumentation } from '@/app/registry/character-limit-indicator-documentation';
import { cometProgressDocumentation } from '@/app/registry/comet-progress-documentation';
import { tagCloudDocumentation } from '@/app/registry/tag-cloud-documentation';
import {
  codeRegistry,
  identity,
  linkedInCoverImage,
  openGraphImage,
  resume,
  site,
} from '@/app/site-data';

const designMarkdown = readFileSync(path.join(process.cwd(), 'DESIGN.md'), 'utf-8');

const expectedProjectParagraphMarkdown = (paragraph: RichText | string) => {
  if (typeof paragraph === 'string') {
    return paragraph;
  }

  return paragraph
    .map(run => {
      if (typeof run === 'string') {
        return run;
      }
      if ('code' in run) {
        return `\`${run.code}\``;
      }
      if ('emphasis' in run) {
        return `*${run.emphasis}*`;
      }
      return run.label;
    })
    .join('');
};

describe('generated Markdown and llms text routes', () => {
  it('serves /index.md with UTF-8 headers, canonical HTML link, no Vary: Accept, and complete absolute links', async () => {
    const response = getProfileMarkdown();
    const profile = await response.text();

    expect(response.status).toBe(200);
    expect(Object.fromEntries(response.headers)).toStrictEqual({
      'cache-control': 'public, max-age=0, must-revalidate',
      'content-type': 'text/markdown; charset=utf-8',
      link: `<${site.url}/>; rel="canonical", </>; rel="alternate"; type="text/html"`,
    });
    expect(profile.startsWith(`# ${identity.name}\n`)).toBeTruthy();
    expect(profile).not.toMatch(/\]\(\//u);
    expect(profile).toContain(`[${resume.label}](${site.url}${resume.href})`);
    expect(profile).toContain(
      'Tuning queries took a busy API’s latency from about 800 ms to 150 ms.'
    );
    expect(profile).toContain(
      'I built calendar and location search in Next.js and cut a key API’s p99 latency from about 15 seconds to 500 ms.'
    );
    expect(profile).toContain('2. Writing the rules for how AI agents argue over my code.');
    expect(profile).toContain('Borya the Welsh Corgi, voomy’s third founder.');
    expect(profile).not.toContain('raw.githubusercontent.com');
    expect(profile).not.toContain('voomy.tv/opengraph-image');
    expect(profile).toContain(
      [
        '9. An unreasonable amount of time watching movies, series, and obscure Twitch streams\u00A0— *with my wife, always*.',
        '   - **top movies**: [Inception](https://www.themoviedb.org/movie/27205) (2010; + most of Nolan), [The Matrix](https://www.themoviedb.org/collection/2344) (1999–2021), [Dune](https://www.themoviedb.org/collection/726871) (2021–2026), [Harry Potter](https://www.themoviedb.org/collection/1241) (2001–2011), [The Lord of the Rings](https://www.themoviedb.org/collection/119) (2001–2003)',
        '   - **top series**: [Mr. Robot](https://www.themoviedb.org/tv/62560) (2015–2019), [Dark](https://www.themoviedb.org/tv/70523) (2017–2020), [Breaking Bad](https://www.themoviedb.org/tv/1396) (2008–2013), [Better Call Saul](https://www.themoviedb.org/tv/60059) (2015–2022), [Stranger Things](https://www.themoviedb.org/tv/66732) (2016–2025), [Loki](https://www.themoviedb.org/tv/84958) (2021–2023; + a lot of Marvel)',
      ].join('\n')
    );
    expect(profile).toContain(`${site.url}${codeRegistry.href}.md`);
    expect(profile).toContain(`[linkedin cover](${site.url}${linkedInCoverImage.href})`);
    expect(profile).toContain(`[open graph](${site.url}${openGraphImage.href})`);
    expect(profile).toContain('## skills\n\n- **backend**: Go, Java/Kotlin, Spring');
    expect(profile).toContain('- **messaging**: Kafka, RabbitMQ');
    expect(profile).toContain('article · [medium en](');
    expect(profile).toContain('talk · [youtube ru](');

    const projectsSection =
      /(?:^|\n)## projects\n\n(?<section>[\s\S]*?)(?:\n\n## |$)/u.exec(profile)?.groups?.[
        'section'
      ] ?? '';
    expect(projectsSection).not.toContain('· preview');
    expect(projectsSection).not.toContain('[preview]');
    const projectSubsections = projectsSection.split(/(?=^### )/mu);
    expect(projectSubsections.map(block => block.split('\n')[0])).toStrictEqual([
      ...featuredProjects.map(project => `### ${project.name} (${project.role})`),
      ...projectGroups.map(group => `### ${group.label}`),
    ]);

    for (const [index, project] of featuredProjects.entries()) {
      const block = projectSubsections[index] ?? '';
      for (const paragraph of project.description) {
        expect(block).toContain(expectedProjectParagraphMarkdown(paragraph));
      }
      for (const link of project.links) {
        expect(block).toContain(`[${link.label}](${link.href})`);
      }
    }
    expect(projectsSection).toContain(
      '`libproc` and `/proc` directly\u00A0— roughly 3× faster than `lsof`.'
    );
    expect(projectsSection).toContain('from `SIGINT` to `SIGTERM` to `SIGKILL`');

    const internalMarkdownHrefs: Record<string, string> = {
      [codeRegistry.href]: `${site.url}${codeRegistry.href}.md`,
      [linkedInCoverImage.href]: `${site.url}${linkedInCoverImage.href}`,
      [openGraphImage.href]: `${site.url}${openGraphImage.href}`,
    };

    for (const [groupIndex, group] of projectGroups.entries()) {
      const block = projectSubsections[featuredProjects.length + groupIndex] ?? '';
      const bulletLines = block.split('\n').filter(line => line.startsWith('- '));
      expect(bulletLines).toHaveLength(group.items.length);
      for (const [itemIndex, project] of group.items.entries()) {
        const line = bulletLines[itemIndex] ?? '';
        expect(line).toContain(`- **${project.name}**: ${project.description}`);
        for (const link of project.links) {
          const expectedHref = internalMarkdownHrefs[link.href] ?? link.href;
          expect(line).toContain(`[${link.label}](${expectedHref})`);
        }
      }
    }
  });

  it('serves /registry.md with UTF-8 headers, canonical HTML link, theming vars, and install/usage docs', async () => {
    const response = getRegistryMarkdown();
    const registry = await response.text();

    expect(response.status).toBe(200);
    expect(Object.fromEntries(response.headers)).toStrictEqual({
      'cache-control': 'public, max-age=0, must-revalidate',
      'content-type': 'text/markdown; charset=utf-8',
      link: `<${site.url}${codeRegistry.href}>; rel="canonical", <${codeRegistry.href}>; rel="alternate"; type="text/html"`,
    });
    expect(registry.startsWith(`# ${codeRegistry.title}\n`)).toBeTruthy();
    expect(registry).not.toMatch(/\]\(\//u);
    expect(registry).toContain(`## ${cometProgressDocumentation.title}`);
    expect(registry).toContain(`[source](${cometProgressDocumentation.sourceHref})`);
    expect(registry).toContain(`\`${cometProgressDocumentation.theming.active}\``);
    expect(registry).toContain(`\`\`\`bash\n${cometProgressDocumentation.installCommand}\n\`\`\``);
    expect(registry).toContain(`\`\`\`tsx\n${cometProgressDocumentation.usage}\n\`\`\``);
    expect(registry).toContain(`## ${tagCloudDocumentation.title}`);
    expect(registry).toContain(`[source](${tagCloudDocumentation.sourceHref})`);
    expect(registry).toContain(`\`\`\`bash\n${tagCloudDocumentation.installCommand}\n\`\`\``);
    expect(registry).toContain(`\`\`\`tsx\n${tagCloudDocumentation.usage}\n\`\`\``);
    expect(registry).toContain(`## ${asciiMediaDocumentation.title}`);
    expect(registry).toContain(`[source](${asciiMediaDocumentation.sourceHref})`);
    expect(registry).toContain(`\`${asciiMediaDocumentation.theming.background}\``);
    expect(registry).toContain(`\`\`\`bash\n${asciiMediaDocumentation.installCommand}\n\`\`\``);
    expect(registry).toContain(`\`\`\`tsx\n${asciiMediaDocumentation.usage}\n\`\`\``);
    expect(registry).toContain(`## ${characterLimitIndicatorDocumentation.title}`);
    expect(registry).toContain(`[source](${characterLimitIndicatorDocumentation.sourceHref})`);
    expect(registry).toContain(`\`${characterLimitIndicatorDocumentation.theming.limit}\``);
    expect(registry).toContain(
      `\`\`\`bash\n${characterLimitIndicatorDocumentation.installCommand}\n\`\`\``
    );
    expect(registry).toContain(`\`\`\`tsx\n${characterLimitIndicatorDocumentation.usage}\n\`\`\``);
    expect(registry).toContain(`## ${bloodRainDocumentation.title}`);
    expect(registry).toContain(`[source](${bloodRainDocumentation.sourceHref})`);
    expect(registry).toContain('`safeZoneWidth`');
    expect(registry).toContain(`\`${bloodRainDocumentation.theming.color}\``);
    expect(registry).toContain(`\`${bloodRainDocumentation.theming.depth}\``);
    expect(registry).toContain(`\`\`\`bash\n${bloodRainDocumentation.installCommand}\n\`\`\``);
    expect(registry).toContain(`\`\`\`tsx\n${bloodRainDocumentation.usage}\n\`\`\``);
  });

  it('serves /llms.txt and /llms-full.txt as UTF-8 plain text with complete absolute content', async () => {
    const llmsResponse = getLlmsIndex();
    const llms = await llmsResponse.text();

    expect(llmsResponse.status).toBe(200);
    expect(Object.fromEntries(llmsResponse.headers)).toStrictEqual({
      'cache-control': 'public, max-age=0, must-revalidate',
      'content-type': 'text/plain; charset=utf-8',
    });
    expect(llms.startsWith(`# ${identity.name}\n\n> `)).toBeTruthy();
    expect(llms).not.toMatch(/\]\(\//u);
    expect(llms).toContain('## Content');
    expect(llms).toContain(`](${site.url}/index.md)`);
    expect(llms).toContain(`](${site.url}/registry.md)`);
    expect(llms).toContain(`](${site.url}/DESIGN.md)`);
    expect(llms).toContain(`](${site.url}/llms-full.txt)`);
    expect(llms).toContain(`](${site.url}${resume.href})`);
    expect(llms).toContain('## Optional');
    expect(llms).toContain(`](${site.url}${linkedInCoverImage.href})`);
    expect(llms).toContain(`](${site.url}${openGraphImage.href})`);

    const fullResponse = getLlmsFull();
    const full = await fullResponse.text();

    expect(fullResponse.status).toBe(200);
    expect(Object.fromEntries(fullResponse.headers)).toStrictEqual({
      'cache-control': 'public, max-age=0, must-revalidate',
      'content-type': 'text/plain; charset=utf-8',
    });
    const [profileText, registryText] = await Promise.all([
      getProfileMarkdown().text(),
      getRegistryMarkdown().text(),
    ]);
    expect(full).toBe(
      `${[profileText.trimEnd(), registryText.trimEnd(), designMarkdown.trimEnd()].join(
        '\n\n---\n\n'
      )}\n`
    );
  });
});
