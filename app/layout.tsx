import { GithubIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Metadata, Viewport } from "next";

import "./globals.css";

import { Link } from "@/components/link";
import { iconButtonClassName } from "@/components/ui/button";

import { createSocialMetadata } from "./metadata";
import { homeSections } from "./profile-data";
import { resume, site, socialImage } from "./site-data";
import { SoundToggle } from "./sound-toggle";
import { ThemePreferences, ThemeToggle } from "./theme-toggle";

export const metadata: Metadata = {
  description: site.description,
  icons: {
    apple: "/apple-touch-icon.png",
    icon: [
      { type: "image/svg+xml", url: "/favicon.svg" },
      { sizes: "32x32", type: "image/png", url: "/favicon-32x32.png" },
      { sizes: "16x16", type: "image/png", url: "/favicon-16x16.png" },
    ],
  },
  metadataBase: new URL(site.url),
  ...createSocialMetadata({
    description: site.openGraphDescription,
    image: socialImage,
    title: site.title,
    url: "/",
  }),
  title: site.title,
};

export const viewport: Viewport = {
  themeColor: [
    { color: site.themeColor.light, media: "(prefers-color-scheme: light)" },
    { color: site.themeColor.dark, media: "(prefers-color-scheme: dark)" },
  ],
  viewportFit: "cover",
};

const headerLinkClassName = "mono-meta flex h-[32px] items-center px-[8px]";

const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => (
  <html lang="en" suppressHydrationWarning>
    <body>
      <ThemePreferences />
      <div className="pointer-events-none absolute top-[8px] right-[8px] left-[8px] z-30 flex flex-wrap justify-end gap-[4px] *:pointer-events-auto">
        <Link
          className={headerLinkClassName}
          href={resume.href}
          target="_blank"
          variant="quiet"
        >
          {resume.title}
        </Link>
        <Link
          className={headerLinkClassName}
          data-page-navigation-link="focus"
          href={`/#${homeSections.connect.id}`}
          variant="quiet"
        >
          {homeSections.connect.title}
        </Link>
        <SoundToggle />
        <ThemeToggle />
        <Link
          aria-label="website source code on GitHub"
          title="website source code on GitHub"
          href={site.repository}
          className={iconButtonClassName}
          variant="quiet"
        >
          <HugeiconsIcon
            aria-hidden="true"
            className="size-[16px] shrink-0"
            icon={GithubIcon}
            strokeWidth={2}
          />
        </Link>
      </div>
      {children}
    </body>
  </html>
);

export default RootLayout;
