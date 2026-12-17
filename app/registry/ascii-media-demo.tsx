import { CodeBlock } from "@/components/code-block";

import type { AsciiMediaPresetKey } from "./ascii-media-documentation";
import {
  asciiMediaDocumentation,
  formatAsciiMediaUsage,
} from "./ascii-media-documentation";
import { AsciiMediaPreview } from "./ascii-media-preview";
import { RegistryDemoSection } from "./documentation-primitives";

const AsciiMediaDemo = () => {
  const usageBlocks: Readonly<Record<AsciiMediaPresetKey, React.ReactNode>> = {
    adaptive: (
      <CodeBlock
        code={formatAsciiMediaUsage("adaptive")}
        language="tsx"
        lineNumbers
      />
    ),
    dark: (
      <CodeBlock
        code={formatAsciiMediaUsage("dark")}
        language="tsx"
        lineNumbers
      />
    ),
    "no-box": (
      <CodeBlock
        code={formatAsciiMediaUsage("no-box")}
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
