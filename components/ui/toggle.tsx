"use client";

import { Toggle as TogglePrimitive } from "@ui-sdk/react/toggle";

import { iconButtonClassName } from "./button";

const Toggle = (
  props: Omit<React.ComponentProps<typeof TogglePrimitive>, "className">
) => <TogglePrimitive className={iconButtonClassName} {...props} />;

export { Toggle };
