import { markdownHeaders, profileMarkdown } from "@/lib/markdown";

export const dynamic = "force-static";

export const GET = () =>
  new Response(profileMarkdown, {
    headers: markdownHeaders("/"),
  });
