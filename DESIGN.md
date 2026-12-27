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
component names follow the same rule (`Comet progress`, `Tag cloud`, `ASCII media`,
`Character limit indicator`, `Blood rain`), and so do roles and kinds in the title row
(`senior Java developer`, `Data Center plugin`, `macOS app`).

Destination tags are the one exception: they stay lowercase even when they name a brand or a format
(`github`, `telegram`, `pdf`, `medium en`), both as visible link labels and inside accessible
entry-link names (`NoSleep github`). Accessible contact names still keep brand casing
(`GitHub hu553in`). See Punctuation.

Source strings hold the lowercase form; CSS may transform them for display. Category section
headings use `uppercase` in `components/section.tsx` while named registry component headings keep
their natural casing (`heading="title"`). The same strings feed section headings, the mobile section
label, and generated Markdown routes; a desktop sidebar item may specify a shorter `sidebarTitle`
(`Character limit`) when the full title would wrap inside `w-44`.

External surfaces keep conventional Title Case: the document title, Open Graph and Twitter titles,
JSON-LD `jobTitle`, the résumé filename, and the LinkedIn cover image defaults. They render inside
other products, where lowercase reads as an error rather than a style. The site's own Open Graph
image text follows the label rule.

## Punctuation

Typographic apostrophes (`’`), en dashes for ranges (`2021–2025`), spaced em dashes for asides with
a non-breaking space before the dash so it never wraps to the start of a line, `·` between meta
items on the same visual line only (never leading or trailing a wrapped line), `×` between
dimensions. Entry metadata link labels name the destination (`github`, `website`, `telegram`, `pdf`,
`page`), not the action; résumé, project, and publication links add the entry title in front for
their accessible name (`voomy website`).

## Typography

Three core faces, each with one job (`app/globals.css`):

- Exposure, static instance at `EXPO -10`, weight 400-500: the page title, the Open Graph title
  line, and the LinkedIn cover headings.
- OpenRunde, 400 and 500: body text and all other headings.
- JetBrains Mono: the metadata register. Navigation, roles, periods, metadata and action link labels
  (entry links, download actions, footer document links), form labels, status output, and code all
  use `mono-meta` or `font-mono`.

Anton (regular, condensed uppercase) is loaded specifically for the `Garrote` featured project
wordmark (`app/garrote-project.tsx`) to echo its standalone risograph site. All `@font-face`
declarations use `font-display: swap`.

Page titles use 26px below `sm` and 48px from `sm` up, both with a line height of 1.2. Named
registry component headings use 18px `font-medium` with a line height of 1.3. Entry titles and body
text use 15px. Entry titles use `font-medium` and body text uses regular weight with
`leading-relaxed`. Mono metadata, navigation, and category section headings use 13px. Category
section headings are uppercase with `tracking-wider`. Navigation and the byline use `leading-snug`.
Inline code uses `0.875em` and code blocks use `12px`. Compact list popovers (`ListPreview`) step
down to `13px` OpenRunde item titles with `11px` mono group labels, years, and inline notes, and
character-limit tooltips use `12px` (`text-xs`).

## Color

The palette is neutral only. Light is near-black ink on a warm off-white (`#fffdfa`); dark is
off-white ink on a cool near-black (`#0e0e11`). Tokens live in `app/globals.css` and are exposed
through Tailwind theme variables. In the interface chrome, the only chromatic colors are the emerald
check after a successful copy and the red character-limit ring at capacity; code samples use Shiki's
GitHub high-contrast syntax colors. The `Garrote` featured project entry (`app/garrote-project.tsx`)
uses a risograph palette inspired by `garrote.hu553in.dev`. It pairs crimson ink (`#bd1626`) with
warm paper (`#faf6f2`) in light mode and `#dc1f3a` with obsidian (`#090909`) in dark mode.

Dividers, navigation borders, and preview frames use ink overlays, `black/10` in light and
`white/10` in dark; code blocks, tab lists, and character-limit tooltips use `--border`, and text
inputs use muted borders. Body text uses `text-foreground/75`. Metadata, category section headings,
inactive navigation, and icon buttons use `text-muted-foreground` (or `text-foreground/65` on
`bg-muted` in light mode to preserve 4.5:1 contrast on tabs and line numbers). Page titles, the
handle, registry component headings, entry titles, and active or hovered links use
`text-foreground`.

The browser chrome follows the theme: `theme-color` meta tags are media-based and rewritten on
manual switches (`app/theme-toggle.tsx`).

## Layout

One column, `max-w-160`, `px-6`, top padding `pt-24` growing to `pt-32` on `sm`. Each regular page
renders a top-level `<footer>` outside `<main>` with the matching bottom padding (`pb-24 sm:pb-32`)
and quiet links to the page's text documents (`DESIGN.md`, its Markdown twin when one exists, and
`llms.txt`). Sections are `py-10` with a hairline `<hr>` between them, never cards or backgrounds,
with the single exception of the `Garrote` featured project plate (`app/garrote-project.tsx`).
Inside entry lists (`work`, `volunteer`, featured `projects`, `writing & speaking`), entries stack
with `gap-4`, each entry pairs its title row and description with `gap-1.5`, and multi-paragraph
entry descriptions separate paragraphs with `gap-2.5`. Compact lists and prose (`about`,
`interests`, `connect`) stack with `gap-3`. In `projects`, featured entries come first, followed by
muted lowercase mono groups stacked with `gap-6` and compact items (`gap-2.5` between items, `gap-1`
below `sm` and `gap-0.5` from `sm` up between title row and short description).

The title row is one line on `sm` and up (wrapping if needed): entry title followed by mono
metadata, with `·` between metadata items. Below `sm` the metadata drops to its own line, except
`résumé` which stays beside its `pdf` link. In `writing & speaking`, the metadata always sits below
the title. `MetaLine` hides leading `·` separators on wrapped lines in CSS, and nested `MetaLine`
instances preserve semantic groups (`role` before `period · site` in `ExperienceEntry`, dimensions
before download actions in `ImageDownloadLinks`). Category section headings are small muted labels,
not display type; hierarchy comes from spacing and the title weight. Named registry components keep
`gap-4` below their 18px heading and between the intro, demo, and code tabs, with `gap-2.5` between
intro paragraphs.

Page navigation lives in a `w-44` sidebar when the page container reaches the `sidebar` threshold
(`@sidebar/page`, `69rem`), positioned left of the column and sticky near the top of the column
(`--sidebar-top`). Below that threshold it becomes a sticky `on this page` disclosure under the
header with a floating panel capped at `50dvh`, transparent at rest and backed by a full-width
frosted bar (`100cqw`, `bg-background/85`, `backdrop-blur-md`) once stuck.

Navigation rows are `min-h-[40px]`; page-chrome icon buttons are `size-[32px]`; segmented tab lists
are `h-[32px]`; toggle-group items are `min-h-[32px]` with `px-[8px]`; the copy button inside code
blocks is `size-[24px]`. Corners are `rounded-sm`. Code blocks, the copy button, tab lists, inline
previews, and character-limit tooltips use `rounded-md`. Inline previews and character-limit
tooltips also use `shadow-sm` and an `8px` offset.

## Links and focus

In `components/link.tsx`, `inline` links in prose and standalone registry links have a muted
underline with offset 4, reduced to 3px on the hero overlay and inside compact list popovers.
`quiet` links in metadata and navigation change color on hover. Any `http` href opens in a new tab
with `rel="noreferrer"`. Preview triggers (`app/inline-preview.tsx`) use the same two button
variants. `inline` prose triggers have the muted underline, and `quiet` project metadata triggers
change color on hover. Hover to preview, click to pin, or tap to toggle. The popover opens above the
trigger when space allows.

Focus is always `focus-visible:outline-ring` at 2px with a 2px offset; navigation rows use a
negative offset so the ring stays inside the row, and hero media overlay controls pair
`outline-white` with a `ring-black` backing ring so focus stays visible over light and dark frames.

In the skills cloud, hovering over a word magnifies nearby words. With no category selected, it also
dims other categories slightly. Hover or focus a category to dim the others further while staying at
or above `text-muted-foreground` contrast. Click or tap a word or category to select that category
(the active category filter uses an underline with a 4px offset, matching links and active toggle
presets). Select it again, choose `all`, or press Escape to clear the selection.

Icon-only controls carry an `aria-label` and a `title`; the title may name the next action where the
state flips (`mute sounds`, `enable sounds`). Icons are `aria-hidden`, `size-[16px]` inside
page-chrome buttons, and come from `@hugeicons/react` (`@hugeicons/core-free-icons`) across brand
marks, contacts, toggles, chevron, copy, and check.

## Navigation behavior

The scrollspy (`app/use-page-location.ts`, `app/page-location.ts`) highlights the section at the
reading line. In the last viewport the reading line moves down so short trailing sections still get
distinct activation intervals without padding the page.

The URL fragment changes only on explicit navigation; ordinary scrolling never rewrites the address.
`back to top` appears once the reader has left the header. Selecting a section in the mobile menu
moves focus to its heading so the next Tab continues inside that section. On `back to top`, desktop
moves focus to `<main>`, while mobile returns focus to the `on this page` button when it fits at the
top of the viewport and to `<main>` otherwise. Modified clicks (middle, ctrl, meta, shift, alt) keep
native link behavior.

## Motion

With `prefers-reduced-motion`, the hero shows its poster and disables its hover ASCII lens (the
explicit `ASCII mode` toggle still switches instantaneously to a static ASCII frame), Comet progress
draws its final frame, latency previews show static bars proportional to each duration, the skills
cloud disables its proximity lens, and `Blood rain` (`registry/default/ui/blood-rain.tsx`, also used
behind the `Garrote` hover backdrop where it additionally requires a fine hover pointer) stays
disabled (as it does in forced colors). Theme changes, the disclosure chevron, and the skills cloud
skip their transitions.

Theme switching is a 3s View Transition with an exponential ease (`--expo-in`). A dedicated
full-viewport mascot layer (`html[data-theme-transition]::after`, `z-index: 2`) dances with the
`/theme-toggle.gif` mask above theme-independent media (`hero-media`, `linkedin-preview`,
`og-preview` at `z-index: 1`) so dark footage never slices the silhouette, then scales out while
`::view-transition-new(root)` reveals the new theme with a centered radial wipe over the final
300ms. Theme-independent media keep their old snapshot underneath their live new layer so WebKit
does not flash blank when live video capture is skipped.

The disclosure chevron rotates over 150ms, and the character-limit ring animates `stroke-dashoffset`
over 300ms when motion is allowed. Outside the skills cloud, theme changes, the `Garrote` plate, and
those two controls, other transitions affect color only.

## Sound

Interface sounds come from `cuelume` (`lib/sounds.ts`). They are off by default, stored under the
`interface-sounds` localStorage key, and play at volume 0.2. `tap` on links, inline and Blood rain
preview triggers, and `back to top`, `select` on skill names, category filters, registry preview
presets, registry code tabs, and section navigation rows (with `direction: "back"` when Escape
clears a pinned skill category), `toggle` on the theme and ASCII toggles, subtle `open` / `close` on
the mobile navigation disclosure, and `success` on copy and LinkedIn cover export. Enabling sound
calls `unlock()` and plays one `toggle` as confirmation.

## Theme

System theme by default. The toggle and the `d` hotkey both flip between light and dark and return
to `system` when the chosen theme matches the OS, so the site keeps following the OS afterwards.
Hovering or focusing the toggle preloads `/theme-toggle.gif` once when View Transitions and motion
are supported, retrying on load failure.

## Media

Hero: 832 x 464 WebP poster with a muted, looping WebM/MP4 video on top, a hover ASCII proximity
lens (`lib/ascii-media-renderer.ts`, `lib/ascii-media-runtime.ts`, `lib/ascii-media-controller.ts`,
`registry/default/ui/ascii-media.tsx`, `app/hero-media.tsx`), dark overlay controls in the
bottom-right corner (`11px` mono `ASCII` toggle and `12px` play/pause icon in `32px` buttons), and a
dark `ASCII media` registry link in the top-right corner whenever ASCII mode is pinned. Playback
failure falls back to the poster.

Open Graph image: 1200 x 630, `#0e0e11` background, Exposure 88px title and OpenRunde 34px muted
description, 96px side padding (`app/_og/create-image.tsx`). The editor at `/open-graph-image`
renders through the same function.

LinkedIn cover image: 1584 x 396, dark diagonal gradient, geometry in pixels so the export does not
depend on the browser font size. Exports at 1x and 2x.

## Text surfaces

Content pages (`/` and `/registry`) have generated Markdown twins (`/index.md` and `/registry.md`)
built from shared data in `app/profile-data.ts`, `app/site-data.ts`, and
`app/registry/*-documentation.ts` through `lib/markdown.ts`. Interactive design tools
(`/linkedin-cover-image` and `/open-graph-image`) are HTML-only. `proxy.ts` and
`lib/content-negotiation.ts` negotiate `Accept: text/markdown` per RFC 9110, emit `Vary: Accept` and
single `Link` alternate headers on negotiated HTML responses, return `406` for unacceptable `Accept`
headers, and serve Markdown 404 responses for unknown `.md` paths and Markdown-preferring requests.
`/llms.txt` indexes all content and tool URLs, `/llms-full.txt` combines the profile, registry, and
design rules into one text document, and `/DESIGN.md` serves this file.

Code samples use Shiki with the GitHub high-contrast themes and a copy button that announces the
result to assistive technology.
