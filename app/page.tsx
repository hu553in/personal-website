import {
  GithubIcon,
  InstagramIcon,
  Linkedin01Icon,
  Mail01Icon,
  NewTwitterIcon,
  TelegramIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { HugeiconsIcon } from '@hugeicons/react';
import type { Metadata } from 'next';
import { Fragment } from 'react';

import { BodyText } from '@/components/body-text';
import { InlineCode } from '@/components/inline-code';
import { Link } from '@/components/link';
import { MetaLine } from '@/components/meta-line';
import { Page } from '@/components/page';
import { PageFooter } from '@/components/page-footer';
import { PageHeader } from '@/components/page-header';
import { Section } from '@/components/section';
import { Separator } from '@/components/ui/separator';

import { ExperienceEntry } from './experience-entry';
import { GarroteProject } from './garrote-project';
import { HeroMedia } from './hero-media';
import { InlinePreviews, InlinePreviewTrigger } from './inline-preview';
import { PageNavigation } from './page-navigation';
import type { ConnectKind, RichText } from './profile-data';
import {
  about,
  connectLabels,
  connectLinks,
  featuredProjects,
  homeNavigationItems,
  homeSections,
  interests,
  projectGroups,
  skills,
  volunteer,
  work,
  writing,
} from './profile-data';
import { tagCloudDocumentation } from './registry/tag-cloud-documentation';
import { codeRegistry, identity, resume, site } from './site-data';
import { SkillsCloud } from './skills-cloud';

const tagCloudHref = `${codeRegistry.href}#${tagCloudDocumentation.id}`;

export const metadata: Metadata = {
  alternates: {
    canonical: '/',
    types: {
      'text/markdown': '/index.md',
    },
  },
};

const [currentPosition] = work;

const connectIcons: Readonly<Record<ConnectKind, IconSvgElement>> = {
  email: Mail01Icon,
  github: GithubIcon,
  instagram: InstagramIcon,
  linkedin: Linkedin01Icon,
  telegram: TelegramIcon,
  x: NewTwitterIcon,
};

const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  alternateName: identity.handle,
  description: site.description,
  image: identity.photo,
  jobTitle: 'Senior Software Engineer',
  name: identity.name,
  sameAs: connectLinks.map(link => link.href).filter(href => href.startsWith('https://')),
  url: site.url,
  worksFor: {
    '@type': 'Organization',
    name: currentPosition.title,
    url: currentPosition.site.href,
  },
};

const projectMetaItems = (
  project: (typeof featuredProjects)[number] | (typeof projectGroups)[number]['items'][number]
) => [
  ...project.links.map(link => ({
    ariaLabel: `${project.name} ${link.label}`,
    ...link,
  })),
  ...(project.preview
    ? [
        {
          content: (
            <InlinePreviewTrigger
              ariaLabel={`${project.name} preview`}
              preview={{ ...project.preview, kind: 'image', label: 'preview' }}
              variant='quiet'
            />
          ),
          label: 'preview',
        },
      ]
    : []),
];

const leadingPunctuationPattern = /^[.,;:!?]/u;

const RichTextContent = ({ runs }: Readonly<{ runs: RichText }>) => (
  <>
    {runs.map((run, index) => {
      if (typeof run === 'string') {
        const previous = runs[index - 1];
        const text =
          typeof previous === 'object' && 'kind' in previous
            ? run.replace(leadingPunctuationPattern, '')
            : run;
        // oxlint-disable-next-line react/no-array-index-key -- Static rich-text runs never reorder and may repeat short connectors like " to ".
        return text ? <Fragment key={index}>{text}</Fragment> : null;
      }

      if ('code' in run) {
        // oxlint-disable-next-line react/no-array-index-key -- Static rich-text runs never reorder.
        return <InlineCode key={index}>{run.code}</InlineCode>;
      }

      if ('href' in run) {
        return (
          <Link key={run.href} href={run.href}>
            {run.label}
          </Link>
        );
      }

      if ('kind' in run) {
        const next = runs[index + 1];
        const trailing =
          typeof next === 'string' ? leadingPunctuationPattern.exec(next)?.[0] : undefined;
        return (
          <Fragment key={run.label}>
            <InlinePreviewTrigger preview={run} {...(trailing ? { trailing } : {})} />
            {trailing ? <span className='sr-only'>{trailing}</span> : null}
          </Fragment>
        );
      }

      return <em key={run.emphasis}>{run.emphasis}</em>;
    })}
  </>
);

const Home = () => (
  <InlinePreviews>
    <script
      type='application/ld+json'
      // oxlint-disable-next-line react/no-danger -- Canonical Next.js JSON-LD pattern; the payload is JSON.stringify of local static data.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
    />
    <Page footer={<PageFooter markdownHref='/index.md' />}>
      <PageHeader leading={<HeroMedia />} title={identity.name}>
        <div className='@container'>
          <p className='text-[15px] leading-snug font-medium text-muted-foreground'>
            <span className='text-foreground'>{identity.handle}</span>
            <span aria-hidden='true' className='mx-[8px]'>
              ·
            </span>
            {identity.role}
            <span aria-hidden='true' className='mx-[8px] @max-[432px]:hidden'>
              ·
            </span>
            <span className='@max-[432px]:block'>{identity.specialization}</span>
          </p>
        </div>
      </PageHeader>

      <PageNavigation items={homeNavigationItems} />

      <Separator className='hidden @sidebar/page:block' />

      <Section {...homeSections.about}>
        <div className='flex flex-col gap-3'>
          {about.map(paragraph => (
            <BodyText key={paragraph}>{paragraph}</BodyText>
          ))}
        </div>
      </Section>

      <Separator />

      <Section {...homeSections.work}>
        <div className='flex flex-col gap-4'>
          <div className='flex flex-wrap items-baseline gap-x-2 gap-y-1'>
            <h3 className='text-[15px] font-medium'>{resume.title}</h3>
            <Link
              aria-label={`${resume.title} ${resume.label}`}
              className='mono-meta'
              href={resume.href}
              target='_blank'
              variant='quiet'
            >
              {resume.label}
            </Link>
          </div>
          {work.map(entry => (
            <ExperienceEntry key={entry.title} entry={entry}>
              <BodyText>
                <RichTextContent runs={entry.description} />
              </BodyText>
            </ExperienceEntry>
          ))}
        </div>
      </Section>

      <Separator />

      <Section {...homeSections.volunteer}>
        <div className='flex flex-col gap-4'>
          {volunteer.map(entry => (
            <ExperienceEntry key={entry.title} entry={entry}>
              <div className='flex flex-col gap-2.5'>
                {entry.description.map(paragraph => (
                  <BodyText key={paragraph[0]}>
                    <RichTextContent runs={paragraph} />
                  </BodyText>
                ))}
              </div>
            </ExperienceEntry>
          ))}
        </div>
      </Section>

      <Separator />

      <Section
        {...homeSections.skills}
        action={
          <Link className='mono-meta leading-snug' href={tagCloudHref}>
            {tagCloudDocumentation.title}
          </Link>
        }
      >
        <SkillsCloud groups={skills} />
      </Section>

      <Separator />

      <Section {...homeSections.projects}>
        <div className='flex flex-col gap-6'>
          <div className='flex flex-col gap-4'>
            {featuredProjects.map(project => {
              const metaItems = [{ label: project.role }, ...projectMetaItems(project)];
              const paragraphs = project.description.map((paragraph, index) => (
                // oxlint-disable-next-line react/no-array-index-key -- Static project paragraphs never reorder.
                <BodyText key={index}>
                  {typeof paragraph === 'string' ? paragraph : <RichTextContent runs={paragraph} />}
                </BodyText>
              ));

              if (project.theme === 'garrote') {
                return (
                  <GarroteProject key={project.name} metaItems={metaItems} name={project.name}>
                    {paragraphs}
                  </GarroteProject>
                );
              }

              return (
                <div key={project.name} className='flex flex-col gap-1.5'>
                  <div className='flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1'>
                    <h3 className='text-[15px] font-medium'>{project.name}</h3>
                    <MetaLine items={metaItems} />
                  </div>
                  <div className='flex flex-col gap-2.5'>{paragraphs}</div>
                </div>
              );
            })}
          </div>
          {projectGroups.map(group => (
            <div key={group.label} className='flex flex-col gap-2.5'>
              <h3 className='mono-meta'>{group.label}</h3>
              <div className='flex flex-col gap-2.5'>
                {group.items.map(project => (
                  <div key={project.name} className='flex flex-col gap-1 sm:gap-0.5'>
                    <div className='flex flex-col items-start gap-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2'>
                      <h4 className='text-[15px] font-medium'>{project.name}</h4>
                      <MetaLine items={projectMetaItems(project)} />
                    </div>
                    <BodyText>{project.description}</BodyText>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Separator />

      <Section {...homeSections.writing}>
        <div className='flex flex-col gap-4'>
          {writing.map(entry => (
            <div key={entry.title} className='flex flex-col gap-1.5'>
              <div className='flex flex-col items-start gap-1'>
                <h3 className='text-[15px] font-medium'>{entry.title}</h3>
                <MetaLine
                  items={[
                    { label: entry.kind },
                    ...entry.details.map(detail => ({
                      ...detail,
                      ariaLabel: `${entry.title} ${detail.label}`,
                    })),
                  ]}
                />
              </div>
              <BodyText>{entry.description}</BodyText>
            </div>
          ))}
        </div>
      </Section>

      <Separator />

      <Section {...homeSections.interests}>
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari/VoiceOver drops list semantics on markerless lists. */}
        <ol className='flex flex-col gap-3' role='list'>
          {interests.map((interest, index) => (
            <li key={interest.id} className='flex items-baseline gap-3'>
              <span aria-hidden='true' className='w-[20px] shrink-0 mono-meta tabular-nums'>
                {String(index + 1).padStart(2, '0')}
              </span>
              <BodyText>
                <RichTextContent runs={interest.content} />
              </BodyText>
            </li>
          ))}
        </ol>
      </Section>

      <Separator />

      <Section {...homeSections.connect}>
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari/VoiceOver drops list semantics on markerless lists. */}
        <ul className='flex flex-col items-start gap-3' role='list'>
          {connectLinks.map(link => (
            <li key={link.href}>
              <Link
                aria-label={`${connectLabels[link.kind]} ${link.label}`}
                className='flex items-center gap-[8px] text-[15px] text-muted-foreground'
                href={link.href}
                variant='quiet'
              >
                <HugeiconsIcon
                  aria-hidden='true'
                  className='size-[16px] shrink-0'
                  icon={connectIcons[link.kind]}
                  strokeWidth={2}
                />
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  </InlinePreviews>
);

export default Home;
