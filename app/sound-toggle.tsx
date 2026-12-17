"use client";

import { VolumeHighIcon, VolumeMute02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { usePreference } from "@ui-sdk/react/preferences";
import { bind } from "cuelume";
import { useEffect } from "react";

import { iconButtonClassName } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { play, sounds, unlock } from "@/lib/sounds";

const SoundToggle = () => {
  const enabled = usePreference(sounds).value === "true";
  useEffect(() => bind(), []);
  const icon = enabled ? VolumeHighIcon : VolumeMute02Icon;

  return (
    <Toggle
      aria-label="interface sounds"
      className={iconButtonClassName}
      pressed={enabled}
      onPressedChange={(pressed) => {
        sounds.set(pressed ? "true" : "false");
        if (pressed) {
          void unlock();
          play("toggle");
        }
      }}
      title={enabled ? "mute sounds" : "enable sounds"}
    >
      <HugeiconsIcon
        aria-hidden="true"
        className="size-[16px] shrink-0"
        icon={icon}
        strokeWidth={2}
      />
    </Toggle>
  );
};

export { SoundToggle };
