import { Fragment } from 'react';

import { BodyText } from '@/components/body-text';
import { CodeBlock } from '@/components/code-block';
import { Section } from '@/components/section';

import { ComponentCodeTabs } from './component-code-tabs';

type DocumentationSegment = string | Readonly<{ code: string }>;
type DocumentationParagraph = readonly DocumentationSegment[];

type RegistryCodeDocumentation = Readonly<{
  installCommand: string;
  sourceHref: string;
  title: string;
  usage: string;
}>;

const InlineCode = ({ children }: Readonly<{ children: string }>) => (
  <code className='inline-block rounded-[0.35em] bg-muted/60 px-[0.4em] py-px align-[0.04em] font-mono text-[0.875em] leading-tight whitespace-nowrap text-foreground/90 ring-1 ring-black/10 ring-inset dark:ring-white/10'>
    {children}
  </code>
);

const DocumentationText = ({ segments }: Readonly<{ segments: DocumentationParagraph }>) => (
  <>
    {segments.map((segment, index) => (
      // oxlint-disable-next-line react/no-array-index-key -- Static documentation segments never reorder.
      <Fragment key={index}>
        {typeof segment === 'string' ? segment : <InlineCode>{segment.code}</InlineCode>}
      </Fragment>
    ))}
  </>
);

const RegistryDemoSection = ({
  children,
  description,
  details,
  id,
  title,
}: Readonly<{
  children: React.ReactNode;
  description: string;
  details: DocumentationParagraph;
  id: string;
  title: string;
}>) => (
  <Section heading='title' id={id} title={title}>
    <div className='flex flex-col gap-2.5'>
      <BodyText>{description}</BodyText>
      <BodyText>
        <DocumentationText segments={details} />
      </BodyText>
    </div>
    {children}
  </Section>
);

const RegistryComponentCodeTabs = ({
  documentation,
}: Readonly<{ documentation: RegistryCodeDocumentation }>) => (
  <ComponentCodeTabs
    installBlock={<CodeBlock code={documentation.installCommand} language='bash' />}
    sourceHref={documentation.sourceHref}
    title={documentation.title}
    usageBlock={<CodeBlock code={documentation.usage} language='tsx' lineNumbers />}
  />
);

export type { DocumentationParagraph };
export { RegistryComponentCodeTabs, RegistryDemoSection };
