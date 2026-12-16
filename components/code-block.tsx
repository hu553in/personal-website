import { createHighlighterCore } from "@shikijs/core";
import { createJavaScriptRegexEngine } from "@shikijs/engine-javascript";
import bash from "@shikijs/langs/bash";
import tsx from "@shikijs/langs/tsx";
import githubDarkHighContrast from "@shikijs/themes/github-dark-high-contrast";
import githubLightHighContrast from "@shikijs/themes/github-light-high-contrast";

import { CodeBlockCopyButton } from "./code-block-copy-button";

const themes = {
  dark: "github-dark-high-contrast",
  light: "github-light-high-contrast",
} as const;

const highlighter = createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  langs: [bash, tsx],
  themes: [githubDarkHighContrast, githubLightHighContrast],
});

interface CodeBlockProperties {
  code: string;
  language: "bash" | "tsx";
}

const CodeBlock = async ({ code, language }: CodeBlockProperties) => {
  const loadedHighlighter = await highlighter;
  const html = loadedHighlighter.codeToHtml(code, {
    lang: language,
    themes,
  });

  return (
    <div className="border-border bg-muted has-[pre:focus-visible]:outline-ring grid grid-cols-[minmax(0,1fr)_auto] items-start rounded-md border has-[pre:focus-visible]:outline-2 has-[pre:focus-visible]:outline-offset-2">
      <div
        className="min-w-0 rounded-l-[inherit]"
        // oxlint-disable-next-line react/no-danger -- Shiki escapes source before returning highlighted HTML.
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <div className="py-[10px] pr-[10px] pl-[6px]">
        <CodeBlockCopyButton code={code} />
      </div>
    </div>
  );
};

export { CodeBlock };
