import { codeRegistry } from "@/app/site-data";
import { markdownHeaders, registryMarkdown } from "@/lib/markdown";

export const dynamic = "force-static";

export const GET = () =>
  new Response(registryMarkdown, {
    headers: markdownHeaders(codeRegistry.href),
  });
