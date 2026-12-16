"use client";

import { usePreference } from "@ui-sdk/react/preferences";
import { bind } from "cuelume";
import { useEffect } from "react";
import { FaVolumeHigh, FaVolumeXmark } from "react-icons/fa6";

import { iconButtonClassName } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { play, sounds } from "@/lib/sounds";

const SoundToggle = () => {
  const enabled = usePreference(sounds).value === "true";
  useEffect(() => bind(), []);
  const Icon = enabled ? FaVolumeHigh : FaVolumeXmark;

  return (
    <Toggle
      aria-label="interface sounds"
      className={iconButtonClassName}
      pressed={enabled}
      onPressedChange={(pressed) => {
        sounds.set(pressed ? "true" : "false");
        if (pressed) {
          play("toggle");
        }
      }}
      title={enabled ? "mute sounds" : "enable sounds"}
    >
      <Icon aria-hidden="true" className="size-[16px] shrink-0" />
    </Toggle>
  );
};

export { SoundToggle };
