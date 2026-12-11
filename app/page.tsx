import type { Metadata } from "next";
import { Fragment } from "react";
import type { IconType } from "react-icons";
import {
  FaEnvelope,
  FaGithub,
  FaInstagram,
  FaLinkedin,
  FaTelegram,
  FaXTwitter,
} from "react-icons/fa6";

import { cn } from "@/lib/utils";

import { HeroMedia } from "./hero-media";
import { PageNavigation } from "./page-navigation";
import {
  BodyText,
  Divider,
  Link,
  MetaLine,
  monoMetaClassName,
  Page,
  PageFooter,
  PageHeader,
  PageTitle,
  Section,
} from "./primitives";
import type { ConnectKind, RichText } from "./profile-data";
import {
  about,
  connectLabels,
  connectLinks,
  homeNavigationItems,
  homeSections,
  interests,
  miscellany,
  projects,
  skills,
  volunteer,
  work,
  writing,
} from "./profile-data";
import { identity, resume, site } from "./site-data";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    types: {
      "text/markdown": "/index.md",
    },
  },
};

const [currentPosition] = work;

const connectIcons: Readonly<Record<ConnectKind, IconType>> = {
  email: FaEnvelope,
  github: FaGithub,
  instagram: FaInstagram,
  linkedin: FaLinkedin,
  telegram: FaTelegram,
  x: FaXTwitter,
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  alternateName: identity.handle,
  description: site.description,
  image: identity.photo,
  jobTitle: "Senior Software Engineer",
  name: identity.name,
  sameAs: connectLinks
    .map((link) => link.href)
    .filter((href) => href.startsWith("https://")),
  url: site.url,
  worksFor: {
    "@type": "Organization",
    name: currentPosition.title,
    url: currentPosition.site.href,
  },
};

const RichTextContent = ({ runs }: Readonly<{ runs: RichText }>) => (
  <>
    {runs.map((run) => {
      if (typeof run === "string") {
        return <Fragment key={run}>{run}</Fragment>;
      }

      if ("href" in run) {
        return (
          <Link key={run.href} href={run.href}>
            {run.label}
          </Link>
        );
      }

      return <em key={run.emphasis}>{run.emphasis}</em>;
    })}
  </>
);

const Home = () => (
  <>
    <script
      type="application/ld+json"
      // oxlint-disable-next-line react/no-danger -- Canonical Next.js JSON-LD pattern; the payload is JSON.stringify of local static data.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
    />
    <Page footer={<PageFooter markdownHref="/index.md" />}>
      <PageHeader>
        <HeroMedia />
        <PageTitle>{identity.name}</PageTitle>
        <p className="text-muted-foreground text-[15px] leading-snug font-medium">
          <span className="text-foreground">{identity.handle}</span>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          {identity.role}
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          {identity.specialization}
        </p>
      </PageHeader>

      <PageNavigation items={homeNavigationItems} />

      <Divider />

      <Section {...homeSections.about}>
        <div className="flex flex-col gap-3">
          {about.map((paragraph) => (
            <BodyText key={paragraph}>{paragraph}</BodyText>
          ))}
        </div>
      </Section>

      <Divider />

      <Section {...homeSections.work}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 className="text-[15px] font-medium">{resume.title}</h3>
            <Link
              aria-label={`${resume.title} ${resume.label}`}
              className={monoMetaClassName}
              href={resume.href}
              target="_blank"
              variant="quiet"
            >
              {resume.label}
            </Link>
          </div>
          {work.map((entry) => (
            <div key={entry.title} className="flex flex-col gap-1.5">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1">
                <h3 className="text-[15px] font-medium">{entry.title}</h3>
                <span className="flex items-baseline gap-2 whitespace-nowrap">
                  <span className={monoMetaClassName}>{entry.role}</span>
                  <span
                    aria-hidden="true"
                    className={cn("hidden sm:inline", monoMetaClassName)}
                  >
                    ·
                  </span>
                </span>
                <MetaLine items={[{ label: entry.period }, entry.site]} />
              </div>
              <BodyText>
                <RichTextContent runs={entry.description} />
              </BodyText>
            </div>
          ))}
        </div>
      </Section>

      <Divider />

      <Section {...homeSections.volunteer}>
        <div className="flex flex-col gap-4">
          {volunteer.map((entry) => (
            <div key={entry.title} className="flex flex-col gap-1.5">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1">
                <h3 className="text-[15px] font-medium">{entry.title}</h3>
                <span className="flex items-baseline gap-2 whitespace-nowrap">
                  <span className={monoMetaClassName}>{entry.role}</span>
                  <span
                    aria-hidden="true"
                    className={cn("hidden sm:inline", monoMetaClassName)}
                  >
                    ·
                  </span>
                </span>
                <MetaLine items={[{ label: entry.period }]} />
              </div>
              <div className="flex flex-col gap-1.5">
                {entry.description.map((paragraph) => (
                  <BodyText key={paragraph}>{paragraph}</BodyText>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Divider />

      <Section {...homeSections.skills}>
        <dl className="grid grid-cols-[max-content_minmax(0,1fr)] items-baseline gap-x-3 gap-y-3">
          {skills.map((group) => (
            <div key={group.label} className="contents">
              <dt className={monoMetaClassName}>{group.label}</dt>
              <dd className="min-w-0">
                {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari/VoiceOver drops list semantics on markerless lists. */}
                <ul className="flex flex-wrap gap-2" role="list">
                  {group.items.map((item) => (
                    <li
                      key={item}
                      className="text-muted-foreground inline-block rounded border border-black/10 px-2.5 py-1 font-mono text-[13px] leading-snug font-medium dark:border-white/10"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      <Divider />

      <Section {...homeSections.projects}>
        <div className="flex flex-col gap-4">
          {projects.map((project) => (
            <div key={project.name} className="flex flex-col gap-1.5">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1">
                <h3 className="text-[15px] font-medium">{project.name}</h3>
                <MetaLine
                  items={[
                    { label: project.role },
                    ...project.links.map((link) => ({
                      ariaLabel: `${project.name} ${link.label}`,
                      ...link,
                    })),
                  ]}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                {project.description.map((paragraph) => (
                  <BodyText key={paragraph}>{paragraph}</BodyText>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Divider />

      <Section {...homeSections.writing}>
        <div className="flex flex-col gap-4">
          {writing.map((entry) => (
            <div key={entry.title} className="flex flex-col gap-1.5">
              <div className="flex flex-col items-start gap-1">
                <h3 className="text-[15px] font-medium">{entry.title}</h3>
                <MetaLine
                  items={entry.details.map((detail) => ({
                    ...detail,
                    ariaLabel: `${entry.title} ${detail.label}`,
                  }))}
                />
              </div>
              <BodyText>{entry.description}</BodyText>
            </div>
          ))}
        </div>
      </Section>

      <Divider />

      <Section {...homeSections.interests}>
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari/VoiceOver drops list semantics on markerless lists. */}
        <ol className="flex flex-col gap-3" role="list">
          {interests.map((interest, index) => (
            <li key={interest.id} className="flex items-baseline gap-3">
              <span
                aria-hidden="true"
                className={cn("w-5 shrink-0 tabular-nums", monoMetaClassName)}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <BodyText>
                <RichTextContent runs={interest.content} />
              </BodyText>
            </li>
          ))}
        </ol>
      </Section>

      <Divider />

      <Section {...homeSections.connect}>
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari/VoiceOver drops list semantics on markerless lists. */}
        <ul className="flex flex-col items-start gap-3" role="list">
          {connectLinks.map((link) => {
            const Icon = connectIcons[link.kind];

            return (
              <li key={link.href}>
                <Link
                  aria-label={`${connectLabels[link.kind]} ${link.label}`}
                  className="text-muted-foreground flex items-center gap-2 text-[15px]"
                  href={link.href}
                  variant="quiet"
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>

      <Divider />

      <Section {...homeSections.miscellany}>
        <div className="flex flex-col gap-4">
          {miscellany.map((tool) => (
            <div key={tool.href} className="flex flex-col gap-1.5">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1">
                <h3 className="text-[15px] font-medium">{tool.title}</h3>
                <MetaLine
                  items={[
                    { label: tool.role },
                    {
                      ariaLabel: `${tool.title} page`,
                      href: tool.href,
                      label: "page",
                    },
                  ]}
                />
              </div>
              <BodyText>{tool.description}</BodyText>
            </div>
          ))}
        </div>
      </Section>
    </Page>
  </>
);

export default Home;
