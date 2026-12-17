import { CodeBlock } from "@/components/code-block";

import type { AsciiMediaVariantKey } from "./ascii-media-documentation";
import {
  asciiMediaDocumentation,
  formatAsciiMediaUsage,
} from "./ascii-media-documentation";
import { AsciiMediaPreview } from "./ascii-media-preview";
import { RegistryDemoSection } from "./documentation-primitives";

const AsciiMediaDemo = () => {
  const usageBlocks: Readonly<Record<AsciiMediaVariantKey, React.ReactNode>> = {
    "adaptive:dark": (
      <CodeBlock
        code={formatAsciiMediaUsage("adaptive", "dark")}
        language="tsx"
        lineNumbers
      />
    ),
    "adaptive:same": (
      <CodeBlock
        code={formatAsciiMediaUsage("adaptive", "same")}
        language="tsx"
        lineNumbers
      />
    ),
    "no-box:dark": (
      <CodeBlock
        code={formatAsciiMediaUsage("no-box", "dark")}
        language="tsx"
        lineNumbers
      />
    ),
    "no-box:same": (
      <CodeBlock
        code={formatAsciiMediaUsage("no-box", "same")}
        language="tsx"
        lineNumbers
      />
    ),
  };

  return (
    <RegistryDemoSection
      description={asciiMediaDocumentation.description}
      details={asciiMediaDocumentation.details}
      id={asciiMediaDocumentation.id}
      title={asciiMediaDocumentation.title}
    >
      <AsciiMediaPreview
        installBlock={
          <CodeBlock
            code={asciiMediaDocumentation.installCommand}
            language="bash"
          />
        }
        usageBlocks={usageBlocks}
      />
    </RegistryDemoSection>
  );
};

export { AsciiMediaDemo };
