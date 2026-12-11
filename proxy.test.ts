// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import {
  codeRegistry,
  linkedInCoverImage,
  openGraphImage,
  site,
} from "@/app/site-data";
import { notFoundMarkdown, profileMarkdown } from "@/lib/markdown";

import { proxy } from "./proxy";

const makeRequest = (
  pathname: string,
  options?: Readonly<{ headers?: Record<string, string>; method?: string }>
) =>
  new NextRequest(`${site.url}${pathname}`, {
    ...(options?.headers ? { headers: options.headers } : {}),
    method: options?.method ?? "GET",
  });

describe("proxy content negotiation", () => {
  it("bypasses non-GET/HEAD, known static routes, assets, and trailing slashes", () => {
    const bypassed = [
      makeRequest("/", { method: "POST" }),
      makeRequest("/_next/static/chunk.js", {
        headers: { accept: "application/json" },
      }),
      makeRequest("/_vinext/image?url=%2Fborya.jpg&w=640&q=75", {
        headers: { accept: "text/markdown" },
      }),
      makeRequest("/r/comet-progress.json", {
        headers: { accept: "application/json" },
      }),
      makeRequest("/borya%2Ejpg", { headers: { accept: "text/markdown" } }),
      makeRequest("/index.md", { headers: { accept: "text/markdown" } }),
      makeRequest("/DESIGN.md", { headers: { accept: "text/markdown" } }),
      makeRequest("/og.png", { headers: { accept: "image/png" } }),
      makeRequest("/registry/", { headers: { accept: "text/markdown" } }),
    ];

    for (const request of bypassed) {
      const response = proxy(request);
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("vary")).toBeNull();
      expect(response.headers.get("link")).toBeNull();
    }
  });

  it("negotiates Markdown, HTML, RSC, and 406 on content and HTML-only routes including HEAD", async () => {
    const homeMd = proxy(
      makeRequest("/", { headers: { accept: "text/markdown, text/html, */*" } })
    );
    expect(homeMd.status).toBe(200);
    expect(homeMd.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8"
    );
    expect(homeMd.headers.get("vary")).toBe("Accept");
    expect(homeMd.headers.get("link")).toBe(
      `<${site.url}/>; rel="canonical", </>; rel="alternate"; type="text/html"`
    );
    await expect(homeMd.text()).resolves.toBe(profileMarkdown);

    const headMd = proxy(
      makeRequest(codeRegistry.href, {
        headers: { accept: "text/markdown" },
        method: "HEAD",
      })
    );
    expect(headMd.status).toBe(200);
    await expect(headMd.text()).resolves.toBe("");

    const homeHtml = proxy(
      makeRequest("/", { headers: { accept: "text/html, */*" } })
    );
    expect(homeHtml.headers.get("x-middleware-next")).toBe("1");
    expect(homeHtml.headers.get("vary")).toBe("Accept");
    expect(homeHtml.headers.get("link")).toBe(
      '</index.md>; rel="alternate"; type="text/markdown"'
    );

    const homeRsc = proxy(
      makeRequest("/", { headers: { accept: "text/x-component" } })
    );
    expect(homeRsc.headers.get("x-middleware-next")).toBe("1");
    expect(homeRsc.headers.get("vary")).toBe("Accept");
    expect(homeRsc.headers.get("link")).toBeNull();

    const home406 = proxy(
      makeRequest("/", { headers: { accept: "application/json" } })
    );
    expect(home406.status).toBe(406);
    expect(home406.headers.get("vary")).toBe("Accept");
    expect(home406.headers.get("link")).toBe(
      '</>; rel="alternate"; type="text/html", </index.md>; rel="alternate"; type="text/markdown"'
    );
    await expect(home406.text()).resolves.toBe("Not Acceptable");

    const head406 = proxy(
      makeRequest("/", { headers: { accept: "image/png" }, method: "HEAD" })
    );
    expect(head406.status).toBe(406);
    await expect(head406.text()).resolves.toBe("");

    for (const toolPath of [linkedInCoverImage.href, openGraphImage.href]) {
      const tool406 = proxy(
        makeRequest(toolPath, { headers: { accept: "text/markdown" } })
      );
      expect(tool406.status).toBe(406);
      expect(tool406.headers.get("link")).toBe(
        `<${toolPath}>; rel="alternate"; type="text/html"`
      );

      for (const accept of ["text/html", "text/x-component"]) {
        const toolOk = proxy(makeRequest(toolPath, { headers: { accept } }));
        expect(toolOk.headers.get("x-middleware-next")).toBe("1");
        expect(toolOk.headers.get("vary")).toBe("Accept");
        expect(toolOk.headers.get("link")).toBeNull();
      }
    }
  });

  it("returns Markdown 404 for unknown .md paths (including /r/ and encoded suffixes) and symmetric Vary on negotiated 404s", async () => {
    const unknownMdResponses = [
      "/no-such-page.md",
      "/r/missing.md",
      "/guide%2Emd",
      "/guide.%6D%64",
    ].map((path) =>
      proxy(makeRequest(path, { headers: { accept: "text/html" } }))
    );
    const unknownMdBodies = await Promise.all(
      unknownMdResponses.map((response) => response.text())
    );
    for (const [index, response] of unknownMdResponses.entries()) {
      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toBe(
        "text/markdown; charset=utf-8"
      );
      expect(response.headers.get("vary")).toBeNull();
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(unknownMdBodies[index]).toBe(notFoundMarkdown);
    }

    const unknownMdHead = proxy(
      makeRequest("/no-such-page.md", { method: "HEAD" })
    );
    expect(unknownMdHead.status).toBe(404);
    await expect(unknownMdHead.text()).resolves.toBe("");

    const unknownNegotiated = proxy(
      makeRequest("/no-such-page", { headers: { accept: "text/markdown" } })
    );
    expect(unknownNegotiated.status).toBe(404);
    expect(unknownNegotiated.headers.get("vary")).toBe("Accept");
    await expect(unknownNegotiated.text()).resolves.toBe(notFoundMarkdown);

    const unknownHtml = proxy(
      makeRequest("/no-such-page", { headers: { accept: "text/html" } })
    );
    expect(unknownHtml.headers.get("x-middleware-next")).toBe("1");
    expect(unknownHtml.headers.get("vary")).toBe("Accept");
  });

  it("bypasses during vinext build-time prerendering so cached headers do not duplicate Link", () => {
    vi.stubEnv("VINEXT_PRERENDER", "1");
    try {
      const response = proxy(makeRequest("/"));
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("link")).toBeNull();
      expect(response.headers.get("vary")).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
