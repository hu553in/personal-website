"use client";

import { PopoverContent as PopoverContentPrimitive } from "@ui-sdk/react/popover";

import { cn } from "@/lib/utils";

export { Popover, PopoverTrigger } from "@ui-sdk/react/popover";

const popoverContentClassName =
  "bg-background text-foreground border-solid border-black/10 dark:border-white/10";

type PopoverContentProps = Omit<
  React.ComponentProps<typeof PopoverContentPrimitive>,
  "className"
> & {
  className?: string;
};

const PopoverContent = ({ className, ...props }: PopoverContentProps) => (
  <PopoverContentPrimitive
    {...props}
    className={cn(popoverContentClassName, className)}
  />
);

export { PopoverContent };
