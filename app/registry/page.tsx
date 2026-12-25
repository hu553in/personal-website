import type { Metadata } from 'next';
import { Fragment } from 'react';

import { BodyText } from '@/components/body-text';
import { MetaLine } from '@/components/meta-line';
import { Page } from '@/components/page';
import { PageFooter } from '@/components/page-footer';
import { PageHeader } from '@/components/page-header';
import { Separator } from '@/components/ui/separator';

import { createSocialMetadata } from '../metadata';
import { PageNavigation } from '../page-navigation';
import { codeRegistry, identity, registrySocialImage } from '../site-data';
import { AsciiMediaDemo } from './ascii-media-demo';
import { asciiMediaDocumentation } from './ascii-media-documentation';
import { BloodRainDemo } from './blood-rain-demo';
import { bloodRainDocumentation } from './blood-rain-documentation';
import { CharacterLimitIndicatorDemo } from './character-limit-indicator-demo';
import { characterLimitIndicatorDocumentation } from './character-limit-indicator-documentation';
import { CometProgressDemo } from './comet-progress-demo';
import { cometProgressDocumentation } from './comet-progress-documentation';
import { TagCloudDemo } from './tag-cloud-demo';
import { tagCloudDocumentation } from './tag-cloud-documentation';

const registryLinks = [
  {
    href: codeRegistry.licenseHref,
    label: 'license (MIT)',
  },
  {
    href: codeRegistry.githubHref,
    label: 'github',
  },
] as const;
const metadataTitle = `${codeRegistry.title} · ${identity.name}`;

const registryItems = [
  {
    content: <CometProgressDemo />,
    id: cometProgressDocumentation.id,
    title: cometProgressDocumentation.title,
  },
  {
    content: <TagCloudDemo />,
    id: tagCloudDocumentation.id,
    title: tagCloudDocumentation.title,
  },
  {
    content: <AsciiMediaDemo />,
    id: asciiMediaDocumentation.id,
    title: asciiMediaDocumentation.title,
  },
  {
    content: <CharacterLimitIndicatorDemo />,
    id: characterLimitIndicatorDocumentation.id,
    sidebarTitle: 'Character limit',
    title: characterLimitIndicatorDocumentation.title,
  },
  {
    content: <BloodRainDemo />,
    id: bloodRainDocumentation.id,
    title: bloodRainDocumentation.title,
  },
] as const;

export const metadata: Metadata = {
  alternates: {
    canonical: codeRegistry.href,
    types: {
      'text/markdown': `${codeRegistry.href}.md`,
    },
  },
  description: codeRegistry.description,
  ...createSocialMetadata({
    description: codeRegistry.description,
    image: registrySocialImage,
    title: metadataTitle,
    url: codeRegistry.href,
  }),
  title: metadataTitle,
};

const RegistryPage = () => (
  <Page footer={<PageFooter markdownHref={`${codeRegistry.href}.md`} />}>
    <PageHeader title={codeRegistry.title}>
      <BodyText>{codeRegistry.description}</BodyText>
      <MetaLine items={registryLinks} />
    </PageHeader>

    <PageNavigation
      items={registryItems.map(item => ({
        id: item.id,
        title: item.title,
        ...('sidebarTitle' in item ? { sidebarTitle: item.sidebarTitle } : {}),
      }))}
      titlePosition='after-home-link'
    />

    <Separator className='hidden @sidebar/page:block' />

    {registryItems.map((item, index) => (
      <Fragment key={item.id}>
        {index > 0 ? <Separator /> : null}
        {item.content}
      </Fragment>
    ))}
  </Page>
);

export default RegistryPage;
