import { Button as ButtonPrimitive } from "@ui-sdk/react/button";

import { cn } from "@/lib/utils";

const buttonClassName =
  "focus-visible:outline-ring rounded-sm motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2";
const iconButtonClassName = cn(
  buttonClassName,
  "text-muted-foreground hover:text-foreground flex size-[32px] items-center justify-center"
);

type ButtonProps = Omit<
  React.ComponentProps<typeof ButtonPrimitive>,
  "className"
> & {
  className?: string;
};

const Button = ({ className, ...props }: ButtonProps) => (
  <ButtonPrimitive className={cn(buttonClassName, className)} {...props} />
);

export { Button, buttonClassName, iconButtonClassName };
