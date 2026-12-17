import { Input as InputPrimitive } from "@ui-sdk/react/input";

import { cn } from "@/lib/utils";

type InputProps = Omit<
  React.ComponentProps<typeof InputPrimitive>,
  "className"
> & {
  className?: string;
};

const Input = ({ className, ...props }: InputProps) => (
  <InputPrimitive
    autoComplete="off"
    className={cn(
      "border-muted-foreground/80 bg-background text-foreground placeholder:text-muted-foreground focus-visible:outline-ring dark:border-muted-foreground/60 block h-[36px] w-full rounded-sm border px-[10px] text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-50",
      className
    )}
    type="text"
    {...props}
  />
);

export { Input };
