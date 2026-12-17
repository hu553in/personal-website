"use client";

import { Fragment, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { AsciiMedia } from "@/registry/default/ui/ascii-media";

import heroPoster from "../hero.webp";
import type { AsciiMediaPresetKey } from "./ascii-media-documentation";
import {
  asciiMediaDocumentation,
  asciiMediaPresetKeys,
  asciiMediaPresets,
} from "./ascii-media-documentation";
import { ComponentCodeTabs } from "./component-code-tabs";

const previewSources = [
  { src: "/hero.webm", type: "video/webm" },
  { src: "/hero.mp4", type: "video/mp4" },
] as const;

const asciiToggleProps = {
  "data-cuelume-toggle": "",
} as const;

interface AsciiMediaPreviewProps {
  installBlock: React.ReactNode;
  usageBlocks: Readonly<Record<AsciiMediaPresetKey, React.ReactNode>>;
}

const AsciiMediaPreview = ({
  installBlock,
  usageBlocks,
}: Readonly<AsciiMediaPreviewProps>) => {
  const [preset, setPreset] = useState<AsciiMediaPresetKey>("adaptive");
  const [pinned, setPinned] = useState(true);
  const activePreset = asciiMediaPresets[preset];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <AsciiMedia
          alt="Interactive ASCII media preview"
          asciiButtonProps={asciiToggleProps}
          fullBackground={activePreset.fullBackground}
          height={464}
          mode={activePreset.mode}
          onPinnedChange={setPinned}
          pinned={pinned}
          src={heroPoster.src}
          video={previewSources}
          width={832}
        />

        <ToggleGroup
          aria-label="ASCII preview presets"
          onValueChange={([nextPreset]) => {
            if (nextPreset) {
              setPreset(nextPreset);
              setPinned(true);
            } else {
              setPinned(false);
            }
          }}
          value={pinned ? [preset] : []}
        >
          {asciiMediaPresetKeys.map((key) => (
            <ToggleGroupItem key={key} data-cuelume-select="" value={key}>
              {asciiMediaPresets[key].label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <ComponentCodeTabs
        installBlock={installBlock}
        sourceHref={asciiMediaDocumentation.sourceHref}
        title={asciiMediaDocumentation.title}
        usageBlock={<Fragment key={preset}>{usageBlocks[preset]}</Fragment>}
      />
    </div>
  );
};

export { AsciiMediaPreview };
