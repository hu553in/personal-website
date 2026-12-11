import { CodeBlock } from "@/components/code-block";

import { BodyText, InlineCode, Section, Subsection } from "../primitives";
import { cometProgressDocumentation } from "./comet-progress-documentation";
import { CometProgressPreview } from "./comet-progress-preview";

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
