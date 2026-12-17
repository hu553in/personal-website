"use client";

import { play } from "@/lib/sounds";
import { TagCloud } from "@/registry/default/ui/tag-cloud";

import type { SkillGroup } from "./profile-data";

const soundAttributes = { "data-cuelume-select": "" } as const;

const SkillsCloud = ({
  groups,
}: Readonly<{ groups: readonly SkillGroup[] }>) => (
  <TagCloud
    filterLabel="filter skills by category"
    filterProps={soundAttributes}
    groups={groups}
    onValueChange={(_category, reason) => {
      if (reason === "escape") {
        play("select", { direction: "back" });
      }
    }}
    tagProps={soundAttributes}
  />
);

export { SkillsCloud };
