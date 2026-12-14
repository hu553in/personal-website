import { BodyText } from "@/components/body-text";
import { CodeBlock } from "@/components/code-block";
import { Section } from "@/components/section";

import { cometProgressDocumentation } from "./comet-progress-documentation";
import { CometProgressPreview } from "./comet-progress-preview";

const InlineCode = ({ children }: Readonly<{ children: string }>) => (
  <code className="bg-muted/60 text-foreground/90 inline-block rounded-[0.35em] px-[0.4em] py-px align-[0.04em] font-mono text-[0.875em] leading-tight whitespace-nowrap ring-1 ring-black/10 ring-inset dark:ring-white/10">
    {children}
  </code>
);

const Subsection = ({
  children,
  title,
}: Readonly<{
  children: React.ReactNode;
  title: string;
}>) => (
  <div className="flex flex-col gap-1.5">
    <h3 className="text-[15px] font-medium">{title}</h3>
    {children}
  </div>
);

const CometProgressDemo = () => (
  <Section
    id={cometProgressDocumentation.id}
    title={cometProgressDocumentation.title}
  >
    <div className="flex flex-col gap-4">
      <BodyText>{cometProgressDocumentation.description}</BodyText>
      <BodyText>
        Override{" "}
        <InlineCode>{cometProgressDocumentation.theming.active}</InlineCode>
        {" and "}
        <InlineCode>{cometProgressDocumentation.theming.empty}</InlineCode> from
        CSS. The defaults derive from{" "}
        <InlineCode>
          {cometProgressDocumentation.theming.fallbacks[0]}
        </InlineCode>
        ,{" "}
        <InlineCode>
          {cometProgressDocumentation.theming.fallbacks[1]}
        </InlineCode>
        , and{" "}
        <InlineCode>
          {cometProgressDocumentation.theming.fallbacks[2]}
        </InlineCode>
        .
      </BodyText>

      <CometProgressPreview />

      <Subsection title="install">
        <CodeBlock
          code={cometProgressDocumentation.installCommand}
          language="bash"
        />
      </Subsection>

      <Subsection title="use">
        <CodeBlock code={cometProgressDocumentation.usage} language="tsx" />
      </Subsection>
    </div>
  </Section>
);

export { CometProgressDemo };
