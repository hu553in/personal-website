import { createHighlighterCore } from "@shikijs/core";
import { createJavaScriptRegexEngine } from "@shikijs/engine-javascript";
import bash from "@shikijs/langs/bash";
import tsx from "@shikijs/langs/tsx";
import githubDarkHighContrast from "@shikijs/themes/github-dark-high-contrast";
import githubLightHighContrast from "@shikijs/themes/github-light-high-contrast";
import type { CSSProperties, ReactNode } from "react";

type HighlightLanguage = "bash" | "tsx";

type HighlightedLine = Readonly<{
  content: ReactNode[];
  lineNumber: number;
}>;

const themes = {
  dark: "github-dark-high-contrast",
  light: "github-light-high-contrast",
} as const;

const highlighter = createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  langs: [bash, tsx],
  themes: [githubDarkHighContrast, githubLightHighContrast],
});

const highlightCode = async (
  code: string,
  language: HighlightLanguage
): Promise<readonly HighlightedLine[]> => {
  const loadedHighlighter = await highlighter;
  const source = code.endsWith("\n") ? code.slice(0, -1) : code;
  const { tokens } = loadedHighlighter.codeToTokens(source, {
    defaultColor: false,
    lang: language,
    themes,
  });

  return tokens.map((line, index) => ({
    content: line.map((token) => (
      <span
        key={token.offset}
        className="text-(--shiki-light) dark:text-(--shiki-dark)"
        style={token.htmlStyle as CSSProperties}
      >
        {token.content}
      </span>
    )),
    lineNumber: index + 1,
  }));
};

export type { HighlightLanguage };
export { highlightCode };
