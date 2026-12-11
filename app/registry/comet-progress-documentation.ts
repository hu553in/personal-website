const cometProgressDocumentation = {
  description:
    "An accessible grid progress bar with a fading, randomized comet tail.",
  id: "comet-progress",
  installCommand:
    "npx shadcn@latest add https://hu553in.dev/r/comet-progress.json",
  theming: {
    active: "--comet-progress-active",
    empty: "--comet-progress-empty",
    fallbacks: ["--primary", "--muted", "--muted-foreground"],
  },
  title: "Comet progress",
  usage: `import { CometProgress } from '@/components/ui/comet-progress';

<CometProgress
  /* Required accessible name. aria-labelledby also works. */
  aria-label="Progress"
  /* Supply actual progress. Clamped to min/max; endpoints update immediately. */
  value={42}
  /* Optional lower bound. Defaults to 0. */
  min={0}
  /* Optional upper bound. Invalid ranges use a finite 100-unit fallback. */
  max={100}
  /* Optional aria-valuetext formatter. Defaults to a rounded percentage. */
  getValueText={(value, min, max) => [value, min, max].join(' / ')}
  /*
   * Optional callback on the first completed frame, with no separate tail exit.
   * Offscreen animation pauses; reduced motion draws without animation.
   * Set value below max to rearm it.
   */
  onAnimationComplete={() => {
    /* React to completion; the caller drives progress, not this callback. */
  }}
  /* Optional classes for the root element. */
  className="max-w-xl"
  /* Forwards other div props to the root. */
  id="progress"
/>;`,
} as const;

export { cometProgressDocumentation };
