import type { RichText, TextRun } from '@/app/profile-data';
import {
  about,
  connectLabels,
  connectLinks,
  featuredProjects,
  homeSections,
  interests,
  projectGroups,
  skills,
  volunteer,
  work,
  writing,
} from '@/app/profile-data';
import { asciiMediaDocumentation } from '@/app/registry/ascii-media-documentation';
import { bloodRainDocumentation } from '@/app/registry/blood-rain-documentation';
import { characterLimitIndicatorDocumentation } from '@/app/registry/character-limit-indicator-documentation';
import { cometProgressDocumentation } from '@/app/registry/comet-progress-documentation';
import type { DocumentationParagraph } from '@/app/registry/documentation-primitives';
import { tagCloudDocumentation } from '@/app/registry/tag-cloud-documentation';
import {
  codeRegistry,
  identity,
  linkedInCoverImage,
  openGraphImage,
  resume,
  roleDescription,
  site,
} from '@/app/site-data';

import design from '../DESIGN.md?raw';

type MarkdownDocument = Readonly<{
  body: string;
  htmlPath: string;
  markdownPath: string;
}>;

const markdownRoutes = {
  home: {
    htmlPath: '/',
    markdownPath: '/index.md',
  },
  registry: {
    htmlPath: codeRegistry.href,
    markdownPath: `${codeRegistry.href}.md`,
  },
} as const;

const markdownPathByHtmlPath: ReadonlyMap<string, string> = new Map(
  Object.values(markdownRoutes).map(({ htmlPath, markdownPath }) => [htmlPath, markdownPath])
);

const toAbsoluteUrl = (href: string) => (href.startsWith('/') ? `${site.url}${href}` : href);

const toMarkdownUrl = (href: string) => {
  if (!href.startsWith('/')) {
    return href;
  }

  return toAbsoluteUrl(markdownPathByHtmlPath.get(href) ?? href);
};

const renderTextRun = (run: TextRun) => {
  if (typeof run === 'string') {
    return run;
  }

  if ('code' in run) {
    return `\`${run.code}\``;
  }

  if ('href' in run) {
    return `[${run.label}](${toMarkdownUrl(run.href)})`;
  }

  if ('kind' in run) {
    return run.label;
  }

  return `*${run.emphasis}*`;
};

const renderRichText = (runs: RichText) => runs.map(run => renderTextRun(run)).join('');

const renderListPreviewBullets = (runs: RichText, indent: string) =>
  runs.flatMap(run => {
    if (typeof run !== 'object' || !('kind' in run) || run.kind !== 'list') {
      return [];
    }

    return run.groups.map(group => {
      const items = group.items
        .map(item => {
          const title = `[${item.title}](${toMarkdownUrl(item.href)})`;
          return `${title} (${item.note ? `${item.meta}; ${item.note}` : item.meta})`;
        })
        .join(', ');
      return `${indent}- **${group.label}**: ${items}`;
    });
  });

const renderDocumentationParagraph = (segments: DocumentationParagraph) =>
  segments.map(segment => (typeof segment === 'string' ? segment : `\`${segment.code}\``)).join('');

const renderProfileMarkdown = () => {
  const workEntries = [
    `### ${resume.title}\n\n[${resume.label}](${toAbsoluteUrl(resume.href)})`,
    ...work.map(entry =>
      [
        `### ${entry.title}`,
        `${entry.role} · ${entry.period} · [${entry.site.label}](${toMarkdownUrl(entry.site.href)})`,
        renderRichText(entry.description),
      ].join('\n\n')
    ),
  ];

  const volunteerEntries = volunteer.map(entry =>
    [
      `### ${entry.title}`,
      `${entry.role} · ${entry.period}`,
      ...entry.description.map(renderRichText),
    ].join('\n\n')
  );

  const skillItems = skills.map(
    group => `- **${group.label}**: ${group.items.map(item => item.name).join(', ')}`
  );

  const projectEntries = [
    ...featuredProjects.map(project =>
      [
        `### ${project.name} (${project.role})`,
        ...project.description.map(paragraph =>
          typeof paragraph === 'string' ? paragraph : renderRichText(paragraph)
        ),
        project.links.map(link => `[${link.label}](${toMarkdownUrl(link.href)})`).join(' · '),
      ].join('\n\n')
    ),
    ...projectGroups.map(group =>
      [
        `### ${group.label}`,
        group.items
          .map(project => {
            const links = project.links
              .map(link => `[${link.label}](${toMarkdownUrl(link.href)})`)
              .join(' · ');
            return `- **${project.name}**: ${project.description} ${links}`;
          })
          .join('\n'),
      ].join('\n\n')
    ),
  ];

  const writingEntries = writing.map(entry =>
    [
      `### ${entry.title}`,
      `${entry.kind} · ${entry.details
        .map(detail => `[${detail.label}](${toMarkdownUrl(detail.href)})`)
        .join(' · ')}`,
      entry.description,
    ].join('\n\n')
  );

  const interestItems = interests.map((interest, index) => {
    const marker = `${index + 1}. `;
    return [
      `${marker}${renderRichText(interest.content)}`,
      ...renderListPreviewBullets(interest.content, ' '.repeat(marker.length)),
    ].join('\n');
  });

  const connectItems = connectLinks.map(
    link => `- ${connectLabels[link.kind]}: [${link.label}](${toMarkdownUrl(link.href)})`
  );

  return `${[
    `# ${identity.name}`,
    `${identity.handle} · ${roleDescription}`,
    `## ${homeSections.about.title}`,
    ...about,
    `## ${homeSections.work.title}`,
    ...workEntries,
    `## ${homeSections.volunteer.title}`,
    ...volunteerEntries,
    `## ${homeSections.skills.title}`,
    skillItems.join('\n'),
    `## ${homeSections.projects.title}`,
    ...projectEntries,
    `## ${homeSections.writing.title}`,
    ...writingEntries,
    `## ${homeSections.interests.title}`,
    interestItems.join('\n'),
    `## ${homeSections.connect.title}`,
    connectItems.join('\n'),
  ].join('\n\n')}\n`;
};

const registryDocumentations = [
  cometProgressDocumentation,
  tagCloudDocumentation,
  asciiMediaDocumentation,
  characterLimitIndicatorDocumentation,
  bloodRainDocumentation,
] as const;

const renderRegistryMarkdown = () =>
  `${[
    `# ${codeRegistry.title}`,
    codeRegistry.description,
    `[license (MIT)](${codeRegistry.licenseHref}) · [github](${codeRegistry.githubHref})`,
    ...registryDocumentations.flatMap(documentation => [
      `## ${documentation.title}`,
      documentation.description,
      renderDocumentationParagraph(documentation.details),
      `[source](${documentation.sourceHref})`,
      '### install',
      `\`\`\`bash\n${documentation.installCommand}\n\`\`\``,
      '### use',
      `\`\`\`tsx\n${documentation.usage}\n\`\`\``,
    ]),
  ].join('\n\n')}\n`;

const renderLlmsIndex = () =>
  `${[
    `# ${identity.name}`,
    `> Personal site of ${identity.name} (${identity.handle}). ${site.description}`,
    '## Content',
    [
      `- [Full profile](${toAbsoluteUrl(markdownRoutes.home.markdownPath)}): About, work and volunteer history, skills, projects, writing and speaking, interests, and contacts`,
      `- [${codeRegistry.title}](${toAbsoluteUrl(markdownRoutes.registry.markdownPath)}): Component documentation and install commands`,
      `- [Design rules](${toAbsoluteUrl('/DESIGN.md')}): Casing, typography, color, layout, motion, and sound rules behind this site`,
      `- [Complete site text](${toAbsoluteUrl('/llms-full.txt')}): Full Markdown text of the profile, ${codeRegistry.title}, and design rules`,
      `- [Résumé](${toAbsoluteUrl(resume.href)}): PDF`,
    ].join('\n'),
    '## Optional',
    [
      `- [${linkedInCoverImage.title}](${toAbsoluteUrl(linkedInCoverImage.href)}): ${linkedInCoverImage.description}`,
      `- [${openGraphImage.title}](${toAbsoluteUrl(openGraphImage.href)}): ${openGraphImage.description}`,
    ].join('\n'),
  ].join('\n\n')}\n`;

const profileMarkdown = renderProfileMarkdown();
const registryMarkdown = renderRegistryMarkdown();
const llmsIndex = renderLlmsIndex();
const llmsFull = `${[profileMarkdown.trimEnd(), registryMarkdown.trimEnd(), design.trimEnd()].join(
  '\n\n---\n\n'
)}\n`;
const notFoundMarkdown = `# Not found\n\nSee [the site index](${toAbsoluteUrl('/llms.txt')}).\n`;

const markdownHeaders = (
  htmlPath: string,
  options?: Readonly<{ varyAccept?: boolean }>
): Record<string, string> => ({
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'Content-Type': 'text/markdown; charset=utf-8',
  Link: `<${toAbsoluteUrl(htmlPath)}>; rel="canonical", <${htmlPath}>; rel="alternate"; type="text/html"`,
  ...(options?.varyAccept === true ? { Vary: 'Accept' } : {}),
});

const markdownDocuments: readonly MarkdownDocument[] = [
  {
    ...markdownRoutes.home,
    body: profileMarkdown,
  },
  {
    ...markdownRoutes.registry,
    body: registryMarkdown,
  },
];

const markdownDocumentByHtmlPath: ReadonlyMap<string, MarkdownDocument> = new Map(
  markdownDocuments.map(document => [document.htmlPath, document])
);

const htmlOnlyPaths: ReadonlySet<string> = new Set([linkedInCoverImage.href, openGraphImage.href]);

export {
  htmlOnlyPaths,
  llmsFull,
  llmsIndex,
  markdownDocumentByHtmlPath,
  markdownDocuments,
  markdownHeaders,
  notFoundMarkdown,
  profileMarkdown,
  registryMarkdown,
};
