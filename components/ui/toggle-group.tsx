"use client";

import { ToggleGroup as ToggleGroupPrimitive } from "@ui-sdk/react/toggle";

import { cn } from "@/lib/utils";

import { Toggle } from "./toggle";

type ToggleGroupProps<T extends string = string> = Omit<
  React.ComponentProps<typeof ToggleGroupPrimitive<T>>,
  "className"
> & {
  className?: string;
};

const ToggleGroup = <T extends string = string>({
  className,
  ...props
}: ToggleGroupProps<T>) => (
  <ToggleGroupPrimitive
    className={cn("flex flex-wrap items-center justify-center", className)}
    {...props}
  />
);

type ToggleGroupItemProps = React.ComponentProps<typeof Toggle>;

const ToggleGroupItem = ({ className, ...props }: ToggleGroupItemProps) => (
  <Toggle
    className={cn(
      "text-muted-foreground not-data-disabled:hover:text-foreground data-pressed:text-foreground inline-flex min-h-[32px] touch-manipulation items-center px-[8px] font-mono text-[13px] leading-snug whitespace-nowrap data-disabled:cursor-not-allowed data-disabled:opacity-50 data-pressed:font-medium data-pressed:underline data-pressed:decoration-current data-pressed:underline-offset-4",
      className
    )}
    {...props}
  />
);

export { ToggleGroup, ToggleGroupItem };
