import { llmsIndex } from "@/lib/markdown";

export const dynamic = "force-static";

export const GET = () =>
  new Response(llmsIndex, {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
