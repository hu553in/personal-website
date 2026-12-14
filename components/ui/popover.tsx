"use client";

import { PopoverContent as PopoverContentPrimitive } from "@ui-sdk/react/popover";

export { Popover, PopoverTrigger } from "@ui-sdk/react/popover";

const PopoverContent = (
  props: Omit<React.ComponentProps<typeof PopoverContentPrimitive>, "className">
) => (
  <PopoverContentPrimitive
    align="start"
    collisionPadding={0}
    sideOffset={0}
    className="bg-background text-foreground flex max-h-[min(50dvh,var(--available-height))] w-(--anchor-width) flex-col overflow-y-auto border-t border-solid border-black/10 *:backface-hidden data-[side=bottom]:border-b dark:border-white/10"
    {...props}
  />
);

export { PopoverContent };
