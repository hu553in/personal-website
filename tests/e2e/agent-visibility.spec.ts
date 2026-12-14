import { expect, test } from "playwright/test";

const headerValues = (
  headers: readonly { name: string; value: string }[],
  name: string
) =>
  headers
    .filter((header) => header.name.toLowerCase() === name.toLowerCase())
    .map((header) => header.value);

const linkEntries = (headers: readonly { name: string; value: string }[]) =>
  headerValues(headers, "link")
    .flatMap((value) => value.split(","))
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

const varyTokens = (headers: readonly { name: string; value: string }[]) =>
  headerValues(headers, "vary")
    .flatMap((value) => value.split(","))
    .map((token) => token.trim().toLowerCase());

const isPersonJsonLd = (raw: string) => {
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null) {
    return false;
  }

  if ("@type" in parsed && parsed["@type"] === "Person") {
    return true;
  }

  if ("@graph" in parsed && Array.isArray(parsed["@graph"])) {
    return parsed["@graph"].some(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "@type" in item &&
        item["@type"] === "Person"
    );
  }

  return false;
};

const jsonLdScriptPattern =
  /<script[^>]+type="application\/ld\+json"[^>]*>(?<content>[\s\S]*?)<\/script>/giu;

const countPersonJsonLdInHtml = (html: string) =>
  [...html.matchAll(jsonLdScriptPattern)].filter((match) =>
    isPersonJsonLd(match.groups?.["content"] ?? "")
  ).length;

for (const route of [
  {
    canonical: "https://hu553in.dev/",
    heading: "# Ruslan Khasanshin",
    markdownPath: "/index.md",
    path: "/",
  },
  {
    canonical: "https://hu553in.dev/registry",
    heading: "# shadcn registry",
    markdownPath: "/registry.md",
    path: "/registry",
  },
]) {
  test(`negotiates Markdown and HTML representations on ${route.path} per RFC 9110`, async ({
    request,
  }) => {
    const htmlResponse = await request.get(route.path, {
      headers: { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
    });
    expect(htmlResponse.status()).toBe(200);
    expect(htmlResponse.headers()["content-type"]).toContain("text/html");
    const htmlHeaders = htmlResponse.headersArray();
    expect(varyTokens(htmlHeaders)).toContain("accept");
    expect(
      linkEntries(htmlHeaders).filter((entry) =>
        entry.includes('rel="alternate"')
      )
    ).toStrictEqual([
      `<${route.markdownPath}>; rel="alternate"; type="text/markdown"`,
    ]);

    const [
      mdResponse,
      mdExcludedHtml,
      mdRejectedRsc,
      mdOverRscWithoutFlight,
      rscResponse,
      htmlFallback,
      rejected,
    ] = await Promise.all([
      request.get(route.path, {
        headers: { Accept: "text/markdown, text/html, */*" },
      }),
      request.get(route.path, {
        headers: { Accept: "text/html;q=0, */*;q=1" },
      }),
      request.get(route.path, {
        headers: { Accept: "text/markdown, text/x-component;q=0" },
      }),
      request.get(route.path, {
        headers: { Accept: "text/x-component, text/markdown;q=0.5" },
      }),
      request.get(route.path, {
        headers: { Accept: "text/x-component", RSC: "1" },
      }),
      request.get(route.path, {
        headers: {
          Accept: "text/markdown;charset=iso-8859-1, text/html;q=0.5",
        },
      }),
      request.get(route.path, {
        headers: { Accept: "application/json" },
      }),
    ]);

    expect(rscResponse.status()).toBe(200);
    expect(rscResponse.headers()["content-type"]).toContain("text/x-component");

    for (const response of [
      mdResponse,
      mdExcludedHtml,
      mdRejectedRsc,
      mdOverRscWithoutFlight,
    ]) {
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toBe(
        "text/markdown; charset=utf-8"
      );
      expect(varyTokens(response.headersArray())).toContain("accept");
      expect(headerValues(response.headersArray(), "link")).toStrictEqual([
        `<${route.canonical}>; rel="canonical", <${route.path}>; rel="alternate"; type="text/html"`,
      ]);
    }
    const mdBody = await mdResponse.text();
    expect(mdBody.startsWith(`${route.heading}\n`)).toBeTruthy();
    expect(mdBody).not.toMatch(/\]\(\//u);

    expect(htmlFallback.status()).toBe(200);
    expect(htmlFallback.headers()["content-type"]).toContain("text/html");
    expect(varyTokens(htmlFallback.headersArray())).toContain("accept");

    expect(rejected.status()).toBe(406);
    expect(varyTokens(rejected.headersArray())).toContain("accept");
    expect(rejected.headers()["link"]).toBe(
      `<${route.path}>; rel="alternate"; type="text/html", <${route.markdownPath}>; rel="alternate"; type="text/markdown"`
    );
  });
}

test("serves direct Markdown, llms.txt, llms-full.txt, robots.txt, and scoped 404s", async ({
  request,
}) => {
  const [
    indexMd,
    registryMd,
    llms,
    llmsFull,
    missingMd,
    missingNegotiated,
    missingHtml,
    robots,
    trailingSlash,
    encodedAsset,
  ] = await Promise.all([
    request.get("/index.md"),
    request.get("/registry.md"),
    request.get("/llms.txt"),
    request.get("/llms-full.txt", { maxRedirects: 0 }),
    request.get("/no-such-page.md"),
    request.get("/no-such-page", { headers: { Accept: "text/markdown" } }),
    request.get("/no-such-page", { headers: { Accept: "text/html" } }),
    request.get("/robots.txt"),
    request.get("/registry/", { maxRedirects: 0 }),
    request.get("/borya%2Ejpg", { headers: { Accept: "text/markdown" } }),
  ]);

  expect(indexMd.status()).toBe(200);
  expect(indexMd.headers()["content-type"]).toBe(
    "text/markdown; charset=utf-8"
  );
  expect(varyTokens(indexMd.headersArray())).not.toContain("accept");
  expect(indexMd.headers()["link"]).toBe(
    '<https://hu553in.dev/>; rel="canonical", </>; rel="alternate"; type="text/html"'
  );

  expect(registryMd.status()).toBe(200);
  expect(registryMd.headers()["content-type"]).toBe(
    "text/markdown; charset=utf-8"
  );
  expect(varyTokens(registryMd.headersArray())).not.toContain("accept");
  expect(registryMd.headers()["link"]).toBe(
    '<https://hu553in.dev/registry>; rel="canonical", </registry>; rel="alternate"; type="text/html"'
  );

  expect(llms.status()).toBe(200);
  expect(llms.headers()["content-type"]).toBe("text/plain; charset=utf-8");

  expect(llmsFull.status()).toBe(200);
  expect(llmsFull.headers()["content-type"]).toBe("text/plain; charset=utf-8");
  const llmsFullBody = await llmsFull.text();
  expect(llmsFullBody).toContain("# Ruslan Khasanshin");
  expect(llmsFullBody).toContain("# shadcn registry");
  expect(llmsFullBody).toContain("# Design");

  const notFoundBodies = await Promise.all([
    missingMd.text(),
    missingNegotiated.text(),
  ]);
  for (const [index, notFound] of [missingMd, missingNegotiated].entries()) {
    expect(notFound.status()).toBe(404);
    expect(notFound.headers()["content-type"]).toBe(
      "text/markdown; charset=utf-8"
    );
    expect(notFoundBodies[index]).toContain("https://hu553in.dev/llms.txt");
  }

  expect(missingHtml.status()).toBe(404);
  expect(missingHtml.headers()["content-type"]).toContain("text/html");
  expect(varyTokens(missingHtml.headersArray())).toContain("accept");
  const missingHtmlBody = await missingHtml.text();
  expect(missingHtmlBody).not.toContain('type="text/markdown"');
  expect(missingHtmlBody).not.toContain('rel="canonical"');

  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  const robotsLines = robotsText
    .split(/\r?\n/u)
    .map((line) => line.replace(/#.*$/u, "").trim())
    .filter((line) => line.length > 0);
  const sitemapLines = robotsLines.filter((line) => /^sitemap:/iu.test(line));
  const directiveLines = robotsLines.filter(
    (line) => !/^sitemap:/iu.test(line)
  );
  expect(sitemapLines).toStrictEqual([
    "Sitemap: https://hu553in.dev/sitemap.xml",
  ]);
  expect(directiveLines[0]).toBe("User-agent: *");
  expect(directiveLines.slice(1).toSorted()).toStrictEqual([
    "Allow: /",
    "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
  ]);

  expect(trailingSlash.status()).toBe(308);
  expect(trailingSlash.headers()["location"]).toBe("/registry");

  expect(encodedAsset.status()).toBe(200);
  expect(encodedAsset.headers()["content-type"]).toBe("image/jpeg");
  expect(varyTokens(encodedAsset.headersArray())).not.toContain("accept");
});

for (const toolPath of ["/linkedin-cover-image", "/open-graph-image"]) {
  test(`keeps ${toolPath} HTML-only without Markdown alternates or Person JSON-LD`, async ({
    request,
  }) => {
    const [rejected, ok, rsc] = await Promise.all([
      request.get(toolPath, { headers: { Accept: "text/markdown" } }),
      request.get(toolPath, { headers: { Accept: "text/html" } }),
      request.get(toolPath, {
        headers: { Accept: "text/x-component", RSC: "1" },
      }),
    ]);

    expect(rejected.status()).toBe(406);
    expect(varyTokens(rejected.headersArray())).toContain("accept");

    expect(rsc.status()).toBe(200);
    expect(rsc.headers()["content-type"]).toContain("text/x-component");

    expect(ok.status()).toBe(200);
    expect(varyTokens(ok.headersArray())).toContain("accept");
    const markdownAlternates = linkEntries(ok.headersArray()).filter(
      (entry) =>
        entry.includes('rel="alternate"') &&
        entry.includes('type="text/markdown"')
    );
    expect(markdownAlternates).toStrictEqual([]);
    const html = await ok.text();
    expect(html).not.toContain('type="text/markdown"');
    expect(countPersonJsonLdInHtml(html)).toBe(0);
  });
}

test.describe("initial HTML without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const [path, label] of [
    ["/open-graph-image", "title"],
    ["/linkedin-cover-image", "role"],
  ] as const) {
    test(`labels focus their inputs on ${path} before hydration`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.getByText(label, { exact: true }).click();
      await expect(page.getByRole("textbox", { name: label })).toBeFocused();
    });
  }

  test("scopes Person JSON-LD, exposes HTML Markdown alternates, and renders main content and top-level footers", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.locator('head link[rel="alternate"][type="text/markdown"]')
    ).toHaveAttribute("href", "https://hu553in.dev/index.md");
    const homeJsonLd = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(homeJsonLd.filter(isPersonJsonLd)).toHaveLength(1);
    await expect(
      page.locator("main").getByText("I’m a backend-heavy software engineer")
    ).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();

    await page.goto("/registry");
    await expect(
      page.locator('head link[rel="alternate"][type="text/markdown"]')
    ).toHaveAttribute("href", "https://hu553in.dev/registry.md");
    const registryJsonLd = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(registryJsonLd.filter(isPersonJsonLd)).toHaveLength(0);
    await expect(
      page
        .locator("main")
        .getByText(
          "npx shadcn@latest add https://hu553in.dev/r/comet-progress.json"
        )
    ).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });
});
