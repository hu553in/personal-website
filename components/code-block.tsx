import {
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockFrame,
  CodeBlockLine,
} from "@/components/ui/code-block";
import type { HighlightLanguage } from "@/lib/highlighter";
import { highlightCode } from "@/lib/highlighter";

import { CodeBlockCopyButton } from "./code-block-copy-button";

interface CodeBlockProperties {
  code: string;
  language: HighlightLanguage;
  lineNumbers?: boolean;
}

const CodeBlock = async ({
  code,
  language,
  lineNumbers = false,
}: CodeBlockProperties) => {
  const lines = await highlightCode(code, language);

  return (
    <CodeBlockFrame>
      <CodeBlockActions>
        <CodeBlockCopyButton code={code} />
      </CodeBlockActions>
      <CodeBlockContent lineNumbers={lineNumbers}>
        {lines.map((line) => (
          <CodeBlockLine key={line.lineNumber}>{line.content}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlockFrame>
  );
};

export { CodeBlock };
