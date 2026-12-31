# Personal website

[![CI](https://github.com/hu553in/personal-website/actions/workflows/ci.yml/badge.svg)](https://github.com/hu553in/personal-website/actions/workflows/ci.yml)

Personal website of Ruslan Khasanshin (hu553in).

Live at [hu553in.dev](https://hu553in.dev).

## What it does

- Renders a single-page profile: about, work, volunteering, skills, projects, writing and speaking,
  interests, and contacts
- Publishes a shadcn registry with demos and install instructions
- Includes an editable LinkedIn cover image with 1x and 2x PNG downloads
- Includes an Open Graph image editor using the site's OG template, with 1200 x 630 PNG downloads
- Offers optional interaction sounds, off by default, with a saved preference
- Keeps rendered content in shared data and generates Markdown twins for content pages
- Serves the design rules as-is at `/DESIGN.md`
- Supports light and dark themes with a system default, a manual toggle, a `d` shortcut, and a
  GIF-masked View Transitions animation on switch
- Ships SEO and agent-readiness surfaces: Open Graph banner, profile-scoped JSON-LD, `robots.txt`
  with `Content-Signal`, `sitemap.xml`, generated `/llms.txt` and `/llms-full.txt`, generated
  `/index.md` and `/registry.md` routes, and RFC 9110 `Accept: text/markdown` content negotiation in
  `proxy.ts`

Page navigation highlights the current section and reveals "back to top" after the header. Short
trailing sections remain selectable in both scroll directions. URL fragments change only on explicit
navigation; ordinary scrolling preserves the current address.

## Requirements

- Bun at the version declared in [package.json](package.json)
- Node.js in the range declared in [package.json](package.json)
- `actionlint` and `shellcheck` for local checks and `cog` for commit hooks
- `uv`, only when rebuilding Open Graph fonts

## Setup

```bash
bun ci
bun dev
```

## Configuration

Shared site identity and metadata live in `app/site-data.ts`; profile content lives in
`app/profile-data.ts`; component docs live in `app/registry/*-documentation.ts`; Markdown renderers
live in `lib/markdown.ts`; content negotiation lives in `lib/content-negotiation.ts` and `proxy.ts`.
Styles and CSS theme tokens live in `app/globals.css`.

## Development

On Linux, run `bun playwright install-deps chromium` once if Chromium lacks system libraries. Use
`bun playwright install-deps` for all three browsers.

```bash
bun check:all
```

Run `bun check:fix` to apply supported fixes before the full check. For static checks only, use
`bun check:static` or `bun check:static:fix`.

`bun build:og-fonts` rebuilds the Open Graph fonts using `uv`.

`bun check:e2e` installs Chromium, builds the production app, and runs the browser tests on an
isolated server at port 3028. It is included in the full check. Failure screenshots and traces are
saved in `test-results/` and uploaded by CI.

To test an existing production build, run `bun playwright test --project chromium`. For all three
browsers, run `bun playwright install firefox webkit` after
`bun playwright install --only-shell chromium`, then `bun playwright test`.

## Deployment

Cloudflare Workers Builds deploys `personal-website` from the GitHub `main` branch. Leave the build
command empty. The deploy command `bun run deploy` generates the shadcn registry, then builds and
deploys the site with `vinext-cloudflare`.

For a manual deployment, run `bun ci` and then `bun run deploy` from an authenticated checkout.

## Tech stack

- vinext on Cloudflare Workers with React and the React Compiler
- Tailwind CSS
- shadcn/ui with UI SDK for controls, preferences, and keyboard shortcuts
- Shiki for server-rendered code samples in the shadcn registry
- `@hugeicons/react` for icons

## Resources

- [Production site](https://hu553in.dev)
- [Markdown version](https://hu553in.dev/index.md)
- [shadcn registry](https://hu553in.dev/registry)
- [shadcn registry Markdown version](https://hu553in.dev/registry.md)
- [LinkedIn cover image](https://hu553in.dev/linkedin-cover-image)
- [Open Graph image](https://hu553in.dev/open-graph-image)
- [LLMs index](https://hu553in.dev/llms.txt)
- [Full site text](https://hu553in.dev/llms-full.txt)
- [Design rules](https://hu553in.dev/DESIGN.md)

## License

[MIT](LICENSE)
