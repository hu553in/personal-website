"use client";

import { Fragment, useRef, useState } from "react";

import { Field } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { play } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import type {
  AsciiFullBackground,
  AsciiMode,
} from "@/registry/default/ui/ascii-media";
import { AsciiMedia } from "@/registry/default/ui/ascii-media";

import heroPoster from "../hero.webp";
import type { AsciiMediaVariantKey } from "./ascii-media-documentation";
import {
  asciiMediaDocumentation,
  getAsciiMediaVariantKey,
} from "./ascii-media-documentation";
import { ComponentCodeTabs } from "./component-code-tabs";

const previewSources = [
  { src: "/hero.webm", type: "video/webm" },
  { src: "/hero.mp4", type: "video/mp4" },
] as const;

const modeOptions = [
  { label: "adaptive", value: "adaptive" },
  { label: "no-box", value: "no-box" },
] as const satisfies readonly { label: string; value: AsciiMode }[];

const fullBackgroundOptions = [
  { label: "match mode", value: "same" },
  { label: "dark", value: "dark" },
] as const satisfies readonly { label: string; value: AsciiFullBackground }[];

type PreviewHint = "choose-match-mode" | "press-ascii" | null;

const previewHintMessages: Readonly<
  Record<Exclude<PreviewHint, null>, string>
> = {
  "choose-match-mode": "Choose match mode to see changes.",
  "press-ascii": "Press ASCII for the full frame.",
};

const radioLabelClassName =
  "group/radio mx-[-4px] my-[-4px] inline-flex cursor-pointer touch-manipulation items-center gap-[6px] px-[4px] py-[4px] font-mono text-[13px] leading-snug whitespace-nowrap motion-safe:transition-colors";

const asciiToggleProps = {
  "data-cuelume-toggle": "",
} as const;

const AsciiOptionGroup = <T extends string>({
  label,
  onValueChange,
  options,
  value,
}: Readonly<{
  label: string;
  onValueChange: (next: T | null) => void;
  options: readonly Readonly<{ label: string; value: T }>[];
  value: T;
}>) => (
  <Field label={label}>
    <RadioGroup
      className="flex items-center gap-4"
      onValueChange={(next, details) => {
        if (details.reason === "list-navigation" && next !== null) {
          const prevIndex = options.findIndex(
            (option) => option.value === value
          );
          const nextIndex = options.findIndex(
            (option) => option.value === next
          );
          play("select", {
            direction: nextIndex >= prevIndex ? "forward" : "back",
            input: "keyboard",
          });
        }
        onValueChange(next);
      }}
      value={value}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            radioLabelClassName,
            value === option.value
              ? "text-foreground font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
          data-cuelume-select=""
        >
          <RadioGroupItem
            className="group-hover/radio:border-foreground/70"
            value={option.value}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </RadioGroup>
  </Field>
);

interface AsciiMediaPreviewProps {
  installBlock: React.ReactNode;
  usageBlocks: Readonly<Record<AsciiMediaVariantKey, React.ReactNode>>;
}

const AsciiMediaPreview = ({
  installBlock,
  usageBlocks,
}: Readonly<AsciiMediaPreviewProps>) => {
  const [mode, setMode] = useState<AsciiMode>("adaptive");
  const [fullBackground, setFullBackground] =
    useState<AsciiFullBackground>("same");
  const [pinned, setPinned] = useState(false);
  const [hint, setHint] = useState<PreviewHint>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const variantKey = getAsciiMediaVariantKey(mode, fullBackground);

  const hasAsciiToggle = () =>
    Boolean(previewRef.current?.querySelector("button[aria-pressed]"));

  const handleModeChange = (nextMode: AsciiMode | null) => {
    if (nextMode === null) {
      return;
    }
    setMode(nextMode);
    setHint(
      hasAsciiToggle() && pinned && fullBackground === "dark"
        ? "choose-match-mode"
        : null
    );
  };

  const handleFullBackgroundChange = (
    nextBackground: AsciiFullBackground | null
  ) => {
    if (nextBackground === null) {
      return;
    }
    setFullBackground(nextBackground);
    setHint(pinned || !hasAsciiToggle() ? null : "press-ascii");
  };

  const handlePinnedChange = (nextPinned: boolean) => {
    setPinned(nextPinned);
    setHint(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div ref={previewRef} className="flex flex-col gap-3">
        <AsciiMedia
          alt="Interactive ASCII media preview"
          asciiButtonProps={asciiToggleProps}
          fullBackground={fullBackground}
          height={464}
          mode={mode}
          onPinnedChange={handlePinnedChange}
          src={heroPoster.src}
          video={previewSources}
          width={832}
        />

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
            <AsciiOptionGroup
              label="mode"
              onValueChange={handleModeChange}
              options={modeOptions}
              value={mode}
            />
            <AsciiOptionGroup
              label="full frame"
              onValueChange={handleFullBackgroundChange}
              options={fullBackgroundOptions}
              value={fullBackground}
            />
          </div>

          <output
            aria-live="polite"
            className={hint ? "mono-meta block leading-snug" : "sr-only"}
          >
            {hint ? previewHintMessages[hint] : ""}
          </output>
        </div>
      </div>

      <ComponentCodeTabs
        installBlock={installBlock}
        sourceHref={asciiMediaDocumentation.sourceHref}
        title={asciiMediaDocumentation.title}
        usageBlock={
          <Fragment key={variantKey}>{usageBlocks[variantKey]}</Fragment>
        }
      />
    </div>
  );
};

export { AsciiMediaPreview };
