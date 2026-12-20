import { Input as InputPrimitive } from '@ui-sdk/react/input';

import { cn } from '@/lib/utils';

type InputProps = Omit<React.ComponentProps<typeof InputPrimitive>, 'className'> & {
  className?: string;
};

const Input = ({ className, ...props }: InputProps) => (
  <InputPrimitive
    autoComplete='off'
    className={cn(
      'block h-[36px] w-full rounded-sm border border-muted-foreground/80 bg-background px-[10px] text-[14px] text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-50 dark:border-muted-foreground/60',
      className
    )}
    type='text'
    {...props}
  />
);

export { Input };
