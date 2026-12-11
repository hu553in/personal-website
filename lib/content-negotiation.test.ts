import { describe, expect, it } from "vitest";

import { negotiateRepresentation } from "./content-negotiation";

describe("RFC 9110 content negotiation", () => {
  it.each([
    { accept: null, expected: "html" },
    { accept: "*/*", expected: "html" },
    { accept: "text/*", expected: "html" },
    { accept: "text/html,application/xhtml+xml,*/*;q=0.8", expected: "html" },
    { accept: "text/html, text/markdown;q=0.5", expected: "html" },
    { accept: "text/markdown;q=0, */*;q=0.8", expected: "html" },
    {
      accept: "text/markdown;charset=iso-8859-1, text/html;q=0.5",
      expected: "html",
    },
    {
      accept: "text/markdown;q=1;charset=iso-8859-1, text/html;q=0.5",
      expected: "html",
    },
    {
      accept:
        "text/markdown;charset=utf-8;q=0.2, text/markdown;q=0.9, text/html;q=0.5",
      expected: "html",
    },
    {
      accept: "text/markdown;constructor=1, text/html;q=0.5",
      expected: "html",
    },
    { accept: "text/markdown", expected: "markdown" },
    { accept: "text/markdown, text/html, */*", expected: "markdown" },
    { accept: "text/html;q=0.8, text/markdown;q=0.9", expected: "markdown" },
    { accept: "text/html;q=0, */*;q=1", expected: "markdown" },
    { accept: "text/*;q=1, text/html;q=0.1", expected: "markdown" },
    {
      accept: 'Text/Markdown; charset="UTF-8"; q=0.9, text/html;q=0.8',
      expected: "markdown",
    },
    {
      accept: 'text/markdown;q=0.8;charset="utf\\-8", text/html;q=0.5',
      expected: "markdown",
    },
    {
      accept: "text/markdown;charset=csUTF8",
      expected: "markdown",
    },
    {
      accept: "text/markdown;charset=csUTF8;q=0, text/markdown",
      expected: "not-acceptable",
    },
    { accept: "text/markdown, text/x-component;q=0", expected: "markdown" },
    {
      accept: "text/x-component, text/markdown;q=0.5",
      expected: "markdown",
    },
    {
      accept: "text/x-component, text/html;q=0, */*;q=0.5",
      expected: "markdown",
    },
    {
      accept: "text/x-component;q=0.8, text/html;q=0.5, text/*;q=0.9",
      expected: "markdown",
    },
    { accept: "text/x-component, text/html", expected: "html" },
    { accept: "text/x-component", expected: "rsc" },
    { accept: "text/x-component, */*", expected: "rsc" },
    { accept: "text/x-component, */*;q=0.8", expected: "rsc" },
    { accept: "text/x-component, text/html;q=0.5, */*", expected: "rsc" },
    {
      accept:
        "text/x-component, text/markdown;q=0.8, text/markdown;charset=utf-8;q=0",
      expected: "rsc",
    },
    {
      accept: "text/x-component;charset=utf-8;q=0, text/x-component",
      expected: "rsc",
    },
    { accept: "text/x-component;charset=utf-8", expected: "not-acceptable" },
    { accept: "", expected: "not-acceptable" },
    { accept: "   ", expected: "not-acceptable" },
    { accept: "application/json", expected: "not-acceptable" },
    { accept: "text/x-component;q=0", expected: "not-acceptable" },
    { accept: "text/markdown;charset=iso-8859-1", expected: "not-acceptable" },
    { accept: "text/html; __proto__=1", expected: "not-acceptable" },
    { accept: "text/html; toString=1", expected: "not-acceptable" },
    { accept: "badtype", expected: "not-acceptable" },
    { accept: "text/markdown;q=1.5", expected: "not-acceptable" },
    { accept: "text/markdown;q=abc", expected: "not-acceptable" },
    { accept: "text/markdown;q=0.5;q=0.8", expected: "not-acceptable" },
    { accept: "text/markdown;broken", expected: "not-acceptable" },
    {
      accept: 'text/markdown;charset="bad"extra"',
      expected: "not-acceptable",
    },
    {
      accept: 'text/markdown;charset="unterminated',
      expected: "not-acceptable",
    },
    {
      accept: "text/html;q=0, text/markdown;q=0, */*;q=1",
      expected: "not-acceptable",
    },
    {
      accept: "text/markdown;charset=utf-8;q=0, text/markdown;q=1",
      expected: "not-acceptable",
    },
  ] as const)(
    "negotiates $accept on Markdown-capable routes as $expected",
    ({ accept, expected }) => {
      expect(negotiateRepresentation(accept, true)).toBe(expected);
    }
  );

  it.each([
    { accept: null, expected: "html" },
    { accept: "text/html;charset=utf-8", expected: "html" },
    { accept: "text/markdown, text/html;q=0.5", expected: "html" },
    { accept: "text/x-component, text/html", expected: "html" },
    { accept: "text/x-component", expected: "rsc" },
    { accept: "text/x-component, */*", expected: "rsc" },
    { accept: "", expected: "not-acceptable" },
    { accept: "text/markdown", expected: "not-acceptable" },
    { accept: "text/html;charset=iso-8859-1", expected: "not-acceptable" },
    { accept: "text/html;q=0, */*", expected: "not-acceptable" },
  ] as const)(
    "negotiates $accept on HTML-only routes as $expected",
    ({ accept, expected }) => {
      expect(negotiateRepresentation(accept, false)).toBe(expected);
    }
  );
});
