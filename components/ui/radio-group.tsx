"use client";

import {
  Radio,
  RadioGroup as RadioGroupPrimitive,
  RadioIndicator,
} from "@ui-sdk/react/radio";

import { cn } from "@/lib/utils";

type RadioGroupProps<T extends string = string> = Omit<
  React.ComponentProps<typeof RadioGroupPrimitive<T>>,
  "className"
> & {
  className?: string;
};

const RadioGroup = <T extends string = string>({
  className,
  ...props
}: RadioGroupProps<T>) => (
  <RadioGroupPrimitive className={cn("grid gap-2", className)} {...props} />
);

type RadioGroupItemProps = Omit<
  React.ComponentProps<typeof Radio>,
  "children" | "className"
> & {
  className?: string;
};

const RadioGroupItem = ({ className, ...props }: RadioGroupItemProps) => (
  <Radio
    className={cn(
      "border-muted-foreground/80 dark:border-muted-foreground/60 data-checked:border-foreground focus-visible:outline-ring inline-flex size-[14px] shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full border bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-safe:transition-colors",
      className
    )}
    {...props}
  >
    <RadioIndicator className="pointer-events-none flex items-center justify-center">
      <span className="bg-foreground size-[6px] rounded-full forced-colors:bg-[CanvasText]" />
    </RadioIndicator>
  </Radio>
);

export { RadioGroup, RadioGroupItem };
