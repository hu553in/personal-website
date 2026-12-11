import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { FaGithub } from "react-icons/fa6";

import "./globals.css";

import { createSocialMetadata } from "./metadata";
import { iconButtonClassName, Link } from "./primitives";
import { site, socialImage } from "./site-data";
import { SoundToggle } from "./sound-toggle";
import { ThemeToggle } from "./theme-toggle";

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

const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => (
  <html lang="en" suppressHydrationWarning>
    <body>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <div className="absolute top-2 right-2 z-30 flex gap-1">
          <SoundToggle />
          <ThemeToggle />
          <Link
            aria-label="website source code on GitHub"
            title="website source code on GitHub"
            href={site.repository}
            className={iconButtonClassName}
            variant="quiet"
          >
            <FaGithub aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        </div>
        {children}
      </ThemeProvider>
    </body>
  </html>
);

export default RootLayout;
