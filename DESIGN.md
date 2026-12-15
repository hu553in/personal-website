# Design

Design rules for this site. Each rule names where it lives in code.

## Casing

Labels are lowercase. A label names a thing or an action and is not a sentence: navigation items,
section and subsection titles, form labels, button and link labels, meta tags such as roles and
periods, tooltips, `aria-label` values, and live-region announcements. Examples: `about`,
`back to top`, `download PNG`, `copy code`, `senior backend engineer`.

Sentences keep sentence case. Body text, descriptions, errors, and status messages with terminal
punctuation start with a capital letter. A single output channel stays in one register, so
`Preparing 2x PNG…` and `Downloaded 2x PNG.` match.

Proper nouns keep their own casing everywhere, inside labels too. This covers people, companies,
products, languages, tools, acronyms (`PNG`, `MIT`, `CLI`), lowercase brands (`voomy`, `shadcn`,
`hu553in`), company names as the company styles them (`QIC digital hub`), published titles of
articles and talks as published, and project names as the project's own README spells them. Registry
component names follow the same rule (`Comet progress`), and so do roles and kinds in the title row
(`senior Java developer`, `Data Center plugin`, `macOS app`).

Link labels are the one exception: they stay lowercase even when they name a brand or a format
(`github`, `telegram`, `pdf`, `medium en`), because they read as destination tags, not names. See
Punctuation.

Source strings hold the lowercase form; CSS may transform them for display. Section headings use
`uppercase` in `components/section.tsx`, and the same strings feed the sidebar, the mobile section
label, and the generated Markdown routes.

External surfaces keep conventional Title Case: the document title, Open Graph and Twitter titles,
JSON-LD `jobTitle`, the résumé filename, and the LinkedIn cover image defaults. They render inside
other products, where lowercase reads as an error rather than a style. The site's own Open Graph
image text follows the label rule.

## Punctuation

Typographic apostrophes (`’`), en dashes for ranges (`2021–2025`), spaced em dashes for asides with
a non-breaking space before the dash so it never wraps to the start of a line, `·` between meta
items, `×` between dimensions. Link labels name the destination (`github`, `website`, `telegram`,
`pdf`, `page`), not the action; the accessible name adds the entry title in front (`voomy website`).

## Typography

Three faces, each with one job (`app/globals.css`):

- Exposure, static instance at `EXPO -10`, weight 400–500: the page title, the Open Graph title
  line, and the LinkedIn cover headings.
- OpenRunde, 400 and 500: body text and all other headings.
- JetBrains Mono: the metadata register. Navigation, roles, periods, link labels, form labels,
  status output, and code all use `mono-meta` or `font-mono`.

All four `@font-face` declarations use `font-display: swap`.

Page titles use 26px below `sm` and 48px from `sm` up, both with a line height of 1.2. Entry titles
and body text use 15px. Entry titles use `font-medium` and body text uses regular weight with
`leading-relaxed`. Mono metadata, navigation, and section headings use 13px. Section headings are
uppercase with `tracking-wider`. Navigation and the byline use `leading-snug`. Inline code uses
`0.875em` and code blocks use `0.75rem`.

## Color

The palette is neutral only. Light is near-black ink on a warm off-white (`#fffdfa`); dark is
off-white ink on a cool near-black (`#0e0e11`). Tokens live in `app/globals.css` and are exposed
through Tailwind theme variables. The only chromatic color is the emerald check after a successful
copy.

Borders and dividers are ink overlays, `black/10` in light and `white/10` in dark, never solid
grays. Body text uses `text-foreground/75`. Metadata, section headings, inactive navigation, and
icon buttons use `text-muted-foreground`. Page titles, the handle, entry titles, and active or
hovered links use `text-foreground`.

The browser chrome follows the theme: `theme-color` meta tags are media-based and rewritten on
manual switches (`app/theme-toggle.tsx`).

## Layout

One column, `max-w-160`, `px-6`, top padding `pt-24` growing to `pt-32` on `sm`. Each regular page
renders a top-level `<footer>` outside `<main>` with the matching bottom padding (`pb-24 sm:pb-32`)
and quiet links to the page's text documents (`DESIGN.md`, its Markdown twin when one exists, and
`llms.txt`). Sections are `py-10` with a hairline `<hr>` between them, never cards or backgrounds.
Inside a section, items stack with `gap-4` and each item is title row plus description with
`gap-1.5`. In `projects`, featured entries come first, followed by muted lowercase mono groups
stacked with `gap-6` and compact items (`gap-2.5` between items, `gap-0.5` between title row and
one-line summary).

The title row is one line on `sm` and up (wrapping if needed): entry title, then mono metadata
separated by `·`. Below `sm` the metadata drops to its own line while `MetaLine` keeps `·` between
its items (only the separator after `role` in `ExperienceEntry` hides); in `writing & speaking`, the
metadata always sits below the title. Section headings are small muted labels, not display type;
hierarchy comes from spacing and the title weight.

Page navigation lives in a `w-44` sidebar at the `sidebar` breakpoint (69rem), positioned left of
the column and sticky at the title line. Below that breakpoint it becomes a sticky `on this page`
disclosure under the header with a floating panel capped at `50dvh`.

Navigation rows are `min-h-10`; page-chrome icon buttons are `size-8`; the copy button inside code
blocks is `size-6`. Corners are `rounded-sm`. Code blocks, the copy button and inline previews use
`rounded-md`. Inline previews also use `shadow-sm`.

## Links and focus

In `components/link.tsx`, `inline` links in prose have a muted underline with offset 4. `quiet`
links in metadata and navigation change color on hover. Any `http` href opens in a new tab with
`rel="noreferrer"`. Inline previews use the same underline on a button. Hover to preview, click to
pin, or tap to toggle. The popover opens above the phrase when space allows.

Focus is always `focus-visible:outline-ring` at 2px with a 2px offset; navigation rows use a
negative offset so the ring stays inside the row.

In the skills cloud, hovering over a word magnifies nearby words. With no category selected, it also
dims other categories slightly. Hover or focus a category to dim the others further. Click or tap a
word or category to select that category. Select it again, choose `all`, or press Escape to clear
the selection.

Icon-only controls carry an `aria-label` and a `title`; the title may name the next action where the
state flips (`mute sounds`, `enable sounds`). Icons are `aria-hidden`, `size-4` inside page-chrome
buttons. `react-icons/fa6` supplies brand marks and the toggle glyphs, `lucide-react` the chevron,
copy, and check.

## Navigation behavior

The scrollspy (`app/use-page-location.ts`, `app/page-location.ts`) highlights the section at the
reading line. In the last viewport the reading line moves down so short trailing sections still get
distinct activation intervals without padding the page.

The URL fragment changes only on explicit navigation; ordinary scrolling never rewrites the address.
`back to top` appears once the reader has left the header. From the sidebar, the next Tab starts at
the top of `<main>`. On mobile, focus returns to the `on this page` button. Modified clicks (middle,
ctrl, meta, shift, alt) keep native link behavior.

## Motion

With `prefers-reduced-motion`, the hero shows its poster and disables its hover ASCII lens (the
explicit `ASCII mode` toggle still switches instantaneously to a static ASCII frame), Comet progress
draws its final frame, latency previews show static bars proportional to each duration, and the
skills cloud disables its proximity lens. Theme changes, the disclosure chevron, and the skills
cloud skip their transitions.

Theme switching is a View Transition masked by `/theme-toggle.gif`, 3s with an exponential ease
(`--expo-in`). Theme-independent media (hero, editor previews) are lifted out of the mask with
`view-transition-name` so they do not re-snapshot.

The disclosure chevron rotates over 150ms. Outside the skills cloud and theme changes, other
transitions affect color only.

## Sound

Interface sounds come from `cuelume` (`lib/sounds.ts`). They are off by default, stored under the
`interface-sounds` localStorage key, and play at volume 0.2. `tick` on links, inline preview
triggers, skill names and filters, and navigation rows, `toggle` on the theme, disclosure, and hero
ASCII controls, `success` on copy and LinkedIn cover export. Enabling sound plays one `toggle` as
confirmation.

## Theme

System theme by default. The toggle and the `d` hotkey both flip between light and dark and return
to `system` when the chosen theme matches the OS, so the site keeps following the OS afterwards.
Hovering or focusing the toggle preloads `/theme-toggle.gif` once when View Transitions and motion
are supported, retrying on load failure.

## Media

Hero: 832 × 464 WebP poster with a muted, looping WebM/MP4 video on top, a hover ASCII proximity
lens (`app/hero-ascii.ts`, `app/hero-ascii-controller.ts`, `app/hero-media.tsx`), and `ASCII mode`
and play/pause controls in the bottom-right corner. Playback failure falls back to the poster.

Open Graph image: 1200 × 630, `#0e0e11` background, Exposure 88px title and OpenRunde 34px muted
description, 96px side padding (`app/_og/create-image.tsx`). The editor at `/open-graph-image`
renders through the same function.

LinkedIn cover image: 1584 × 396, dark diagonal gradient, geometry in pixels so the export does not
depend on the browser font size. Exports at 1x and 2x.

## Text surfaces

Content pages (`/` and `/registry`) have generated Markdown twins (`/index.md` and `/registry.md`)
built from shared data in `app/profile-data.ts`, `app/site-data.ts`, and
`app/registry/comet-progress-documentation.ts` through `lib/markdown.ts`. Interactive design tools
(`/linkedin-cover-image` and `/open-graph-image`) are HTML-only. `proxy.ts` and
`lib/content-negotiation.ts` negotiate `Accept: text/markdown` per RFC 9110, emit `Vary: Accept` and
single `Link` alternate headers on negotiated HTML responses, return `406` for unacceptable `Accept`
headers, and serve Markdown 404 responses for unknown `.md` paths and Markdown-preferring requests.
`/llms.txt` indexes all content and tool URLs, `/llms-full.txt` combines the profile, registry, and
design rules into one text document, and `/DESIGN.md` serves this file.

Code samples use Shiki with the GitHub high-contrast themes and a copy button that announces the
result to assistive technology.
