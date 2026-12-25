import { describe, expect, it } from 'bun:test';

import { within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';

import Home from './page';
import type { RichText } from './profile-data';
import {
  connectLabels,
  connectLinks,
  featuredProjects,
  interests,
  projectGroups,
  skills,
} from './profile-data';
import { identity, site } from './site-data';

const renderHome = () => {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(<Home />);
  return { container, page: within(container) };
};

const plainProjectParagraph = (paragraph: RichText | string) => {
  if (typeof paragraph === 'string') {
    return paragraph;
  }

  return paragraph
    .map(run => {
      if (typeof run === 'string') {
        return run;
      }
      if ('code' in run) {
        return run.code;
      }
      if ('emphasis' in run) {
        return run.emphasis;
      }
      return run.label;
    })
    .join('');
};

describe('home page', () => {
  it('short links identify their destination without changing visible labels', () => {
    const { page } = renderHome();
    const resume = page.getByRole('link', { name: 'résumé pdf' });
    expect(resume.textContent).toBe('pdf');
    expect(resume.getAttribute('href')).toBe('/resume.pdf');

    const repository = page.getByRole('link', { name: 'Skills github' });
    expect(repository.textContent).toBe('github');
    expect(repository.getAttribute('href')).toBe('https://github.com/hu553in/skills');

    const website = page.getByRole('link', { name: 'voomy website' });
    expect(website.textContent).toBe('website');
    expect(website.getAttribute('href')).toBe('https://voomy.tv/product');

    const garroteWebsite = page.getByRole('link', { name: 'Garrote website' });
    expect(garroteWebsite.textContent).toBe('website');
    expect(garroteWebsite.getAttribute('href')).toBe('https://garrote.hu553in.dev');

    const garroteRepository = page.getByRole('link', { name: 'Garrote github' });
    expect(garroteRepository.textContent).toBe('github');
    expect(garroteRepository.getAttribute('href')).toBe('https://github.com/hu553in/garrote');

    const linkedInTemplate = page.getByRole('link', {
      name: 'Social image generators linkedin cover',
    });
    expect(linkedInTemplate.textContent).toBe('linkedin cover');
    expect(linkedInTemplate.getAttribute('href')).toBe('/linkedin-cover-image');

    const openGraphTemplate = page.getByRole('link', {
      name: 'Social image generators open graph',
    });
    expect(openGraphTemplate.textContent).toBe('open graph');
    expect(openGraphTemplate.getAttribute('href')).toBe('/open-graph-image');
  });

  it('publication links identify the work and preserve the kind and language labels', () => {
    const { container, page } = renderHome();
    const writingSection = container.querySelector('#writing-and-speaking');
    const kindLabels = [...(writingSection?.querySelectorAll('.mono-meta span > span') ?? [])].map(
      node => node.textContent
    );
    expect(kindLabels).toContain('article');
    expect(kindLabels).toContain('talk');

    const article = page.getByRole('link', {
      name: 'How we’re reducing divergence across Go services medium en',
    });
    expect(article.textContent).toBe('medium en');

    const talk = page.getByRole('link', {
      name: 'Designing a Real-World High-Scale Content Filtering System youtube ru',
    });
    expect(talk.textContent).toBe('youtube ru');
    expect(talk.getAttribute('href')).toBe('https://www.youtube.com/watch?v=Xkidzosg02E');
  });

  it('renders featured projects followed by grouped compact projects without miscellany', () => {
    const { container, page } = renderHome();

    const compactProjects = projectGroups.flatMap(group => group.items);
    const allProjectNames = [
      ...featuredProjects.map(project => project.name),
      ...compactProjects.map(project => project.name),
    ];
    expect(new Set(allProjectNames).size).toBe(allProjectNames.length);

    const projectSection = container.querySelector('#projects');
    expect(
      [...(projectSection?.querySelectorAll('h3') ?? [])].map(heading => heading.textContent)
    ).toStrictEqual([
      ...featuredProjects.map(project => project.name),
      ...projectGroups.map(group => group.label),
    ]);
    expect(
      [...(projectSection?.querySelectorAll('h4') ?? [])].map(heading => heading.textContent)
    ).toStrictEqual(compactProjects.map(project => project.name));

    for (const project of featuredProjects) {
      for (const paragraph of project.description) {
        expect(projectSection?.textContent).toContain(plainProjectParagraph(paragraph));
      }
      for (const link of project.links) {
        expect(
          page.getByRole('link', { name: `${project.name} ${link.label}` }).getAttribute('href')
        ).toBe(link.href);
      }
    }
    expect(
      [...(projectSection?.querySelectorAll('code') ?? [])].map(node => node.textContent)
    ).toStrictEqual(['libproc', '/proc', 'lsof', 'SIGINT', 'SIGTERM', 'SIGKILL']);
    for (const project of compactProjects) {
      expect(projectSection?.textContent).toContain(project.description);
      for (const link of project.links) {
        expect(
          page.getByRole('link', { name: `${project.name} ${link.label}` }).getAttribute('href')
        ).toBe(link.href);
      }
    }

    if (!(projectSection instanceof HTMLElement)) {
      throw new TypeError('Expected #projects section');
    }
    const projects = within(projectSection);
    expect(projects.getAllByRole('button')).toHaveLength(3);
    for (const expectedName of ['voomy preview', 'T3Usage preview', 'ASCII profile card preview']) {
      const button = projects.getByRole('button', { name: expectedName });
      expect(button.textContent).toBe('preview');
      expect(button.closest('.mono-meta')).not.toBeNull();
    }
  });

  it('uses semantic landmarks, headings, accessible lists, and scoped Person JSON-LD', () => {
    const { container, page } = renderHome();

    for (const sectionId of ['work', 'volunteer', 'projects', 'writing-and-speaking']) {
      expect(container.querySelectorAll(`#${sectionId} h3`).length).toBeGreaterThan(0);
    }

    const filters = page.getByRole('group', {
      name: 'filter skills by category',
    });
    expect(
      within(filters)
        .getAllByRole('button')
        .map(button => button.textContent)
    ).toStrictEqual(['all', ...skills.map(group => group.label)]);
    for (const { items, label } of skills) {
      for (const { name } of items) {
        expect(page.getByRole('button', { name: `${name}, ${label}` }).textContent).toBe(name);
      }
    }

    const skillsSection = container.querySelector('#skills');
    if (!(skillsSection instanceof HTMLElement)) {
      throw new TypeError('Expected #skills section');
    }
    const tagCloudLink = within(skillsSection).getByRole('link', {
      name: 'Tag cloud',
    });
    expect(tagCloudLink.getAttribute('href')).toBe('/registry#tag-cloud');

    const interestsList = container.querySelector('#interests ol[role="list"]');
    expect(interestsList?.querySelectorAll('li')).toHaveLength(interests.length);
    expect(interestsList?.querySelector('li > span')?.getAttribute('aria-hidden')).toBe('true');

    const connectList = container.querySelector('#connect ul[role="list"]');
    expect(connectList?.querySelectorAll('li')).toHaveLength(connectLinks.length);
    for (const link of connectLinks) {
      expect(
        page
          .getByRole('link', {
            name: `${connectLabels[link.kind]} ${link.label}`,
          })
          .getAttribute('href')
      ).toBe(link.href);
    }

    const footer = page.getByRole('contentinfo');
    expect(footer.closest('main')).toBeNull();
    expect(within(footer).getByRole('link', { name: 'DESIGN.md' }).getAttribute('href')).toBe(
      '/DESIGN.md'
    );
    expect(within(footer).getByRole('link', { name: 'index.md' }).getAttribute('href')).toBe(
      '/index.md'
    );
    expect(within(footer).getByRole('link', { name: 'llms.txt' }).getAttribute('href')).toBe(
      '/llms.txt'
    );

    const jsonLdScript = container.querySelector('script[type="application/ld+json"]');
    expect(jsonLdScript).not.toBeNull();
    const jsonLd = JSON.parse(jsonLdScript?.textContent ?? '{}') as Record<string, unknown>;
    expect(jsonLd).toMatchObject({
      '@type': 'Person',
      alternateName: identity.handle,
      description: site.description,
      name: identity.name,
      url: site.url,
    });
  });
});
