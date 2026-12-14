"use client";

import { Toggle as TogglePrimitive } from "@ui-sdk/react/toggle";

import { cn } from "@/lib/utils";

import { buttonClassName } from "./button";

export { ToggleGroup } from "@ui-sdk/react/toggle";

type ToggleProps = Omit<
  React.ComponentProps<typeof TogglePrimitive>,
  "className"
> & {
  className?: string;
};

const Toggle = ({ className, ...props }: ToggleProps) => (
  <TogglePrimitive className={cn(buttonClassName, className)} {...props} />
);

export { Toggle };
