"use client";

import { Link } from "@/components/link";
import { AsciiMedia } from "@/registry/default/ui/ascii-media";

import heroPoster from "./hero.webp";
import { asciiMediaDocumentation } from "./registry/ascii-media-documentation";
import { codeRegistry } from "./site-data";

const asciiMediaHref = `${codeRegistry.href}#${asciiMediaDocumentation.id}`;

const heroSources = [
  { src: "/hero.webm", type: "video/webm" },
  { src: "/hero.mp4", type: "video/mp4" },
] as const;

const heroAsciiButtonProps = {
  "data-cuelume-toggle": "",
} as const;

const HeroMedia = () => (
  <div
    className="group/hero relative isolate mb-8"
    style={{ viewTransitionName: "hero-media" }}
  >
    <AsciiMedia
      alt=""
      asciiButtonProps={heroAsciiButtonProps}
      height={464}
      src={heroPoster.src}
      video={heroSources}
      width={832}
    />
    <Link
      className="absolute top-[8px] right-[8px] z-20 hidden h-[32px] touch-manipulation items-center rounded-sm bg-black/70 px-[8px] font-mono text-[11px] leading-none font-medium text-white decoration-white/50 underline-offset-[3px] group-has-aria-pressed/hero:inline-flex hover:bg-black/90 hover:text-white hover:decoration-white focus-visible:ring-2 focus-visible:ring-black focus-visible:outline-white forced-colors:border"
      href={asciiMediaHref}
    >
      {asciiMediaDocumentation.title}
    </Link>
  </div>
);

export { HeroMedia };
