import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { negotiateRepresentation } from "@/lib/content-negotiation";
import {
  htmlOnlyPaths,
  markdownDocumentByHtmlPath,
  markdownDocuments,
  markdownHeaders,
  notFoundMarkdown,
} from "@/lib/markdown";

const knownMarkdownPaths: ReadonlySet<string> = new Set([
  "/DESIGN.md",
  ...markdownDocuments.map((document) => document.markdownPath),
]);

const assetExtensionPattern =
  /\.(?:css|gif|ico|jpeg|jpg|js|json|mp4|pdf|png|svg|txt|webm|webp|woff|woff2|xml)$/iu;

const unreservedCharPattern = /^[A-Za-z0-9._~-]$/u;

const decodeUnreserved = (pathname: string) =>
  pathname.replaceAll(/%(?<hex>[0-9A-Fa-f]{2})/gu, (match, hex: string) => {
    const decoded = String.fromCodePoint(Number.parseInt(hex, 16));
    return unreservedCharPattern.test(decoded) ? decoded : match;
  });

const shouldBypass = (pathname: string, decodedPathname: string) =>
  pathname.startsWith("/_next/") ||
  pathname.startsWith("/_vinext/") ||
  (pathname.length > 1 && pathname.endsWith("/")) ||
  knownMarkdownPaths.has(pathname) ||
  assetExtensionPattern.test(decodedPathname);

const notAcceptableResponse = (isHead: boolean, linkHeader: string) =>
  new NextResponse(isHead ? null : "Not Acceptable", {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      Link: linkHeader,
      Vary: "Accept",
    },
    status: 406,
  });

const markdownNotFoundResponse = (isHead: boolean, varyAccept: boolean) => {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "Content-Type": "text/markdown; charset=utf-8",
  };
  if (varyAccept) {
    headers["Vary"] = "Accept";
  }

  return new NextResponse(isHead ? null : notFoundMarkdown, {
    headers,
    status: 404,
  });
};

const nextWithVaryAccept = () => {
  const response = NextResponse.next();
  response.headers.set("Vary", "Accept");
  return response;
};

const proxy = (request: NextRequest) => {
  // Prerender captures Link headers into the static cache and appends them after
  // runtime proxy headers; skip here so Link alternates are emitted only once.
  if (process.env["VINEXT_PRERENDER"] === "1") {
    return NextResponse.next();
  }

  const { method } = request;
  if (method !== "GET" && method !== "HEAD") {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  const decodedPathname = decodeUnreserved(pathname);
  if (shouldBypass(pathname, decodedPathname)) {
    return NextResponse.next();
  }

  const isHead = method === "HEAD";
  if (decodedPathname.toLowerCase().endsWith(".md")) {
    return markdownNotFoundResponse(isHead, false);
  }

  const accept = request.headers.get("accept");
  const document = markdownDocumentByHtmlPath.get(pathname);
  if (document) {
    const decision = negotiateRepresentation(accept, true);
    if (decision === "rsc") {
      return nextWithVaryAccept();
    }

    if (decision === "markdown") {
      return new NextResponse(isHead ? null : document.body, {
        headers: markdownHeaders(document.htmlPath, { varyAccept: true }),
        status: 200,
      });
    }

    if (decision === "not-acceptable") {
      return notAcceptableResponse(
        isHead,
        `<${document.htmlPath}>; rel="alternate"; type="text/html", <${document.markdownPath}>; rel="alternate"; type="text/markdown"`
      );
    }

    const response = nextWithVaryAccept();
    response.headers.set(
      "Link",
      `<${document.markdownPath}>; rel="alternate"; type="text/markdown"`
    );
    return response;
  }

  if (htmlOnlyPaths.has(pathname)) {
    const decision = negotiateRepresentation(accept, false);
    if (decision === "not-acceptable") {
      return notAcceptableResponse(
        isHead,
        `<${pathname}>; rel="alternate"; type="text/html"`
      );
    }

    return nextWithVaryAccept();
  }

  if (negotiateRepresentation(accept, true) === "markdown") {
    return markdownNotFoundResponse(isHead, true);
  }

  return nextWithVaryAccept();
};

export { proxy };
