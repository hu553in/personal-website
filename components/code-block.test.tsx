import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { CodeBlock } from "./code-block";

describe(CodeBlock, () => {
  afterEach(cleanup);

  it("makes overflowing code reachable from the keyboard and leaves install blocks unnumbered by default", async () => {
    const { container } = render(
      await CodeBlock({ code: "echo hello", language: "bash" })
    );
    const code = container.querySelector("pre");

    expect(code?.tabIndex).toBe(0);
    expect(code?.dataset["numbered"]).toBeUndefined();
    code?.focus();
    expect(document.activeElement).toBe(code);
  });

  it("renders numbered lines and preserves blank lines when lineNumbers is enabled", async () => {
    const { container } = render(
      await CodeBlock({
        code: "const a = 1;\n\nexport { a };\n",
        language: "tsx",
        lineNumbers: true,
      })
    );
    const pre = container.querySelector("pre");
    const lines = container.querySelectorAll('[data-slot="code-block-line"]');

    expect(pre?.dataset["numbered"]).toBe("true");
    expect(lines).toHaveLength(3);
    expect(lines[1]?.textContent).toBe("\n");
  });
});
