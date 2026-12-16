import { Input as InputPrimitive } from "@ui-sdk/react/input";

const Input = (
  props: Omit<React.ComponentProps<typeof InputPrimitive>, "className">
) => (
  <InputPrimitive
    autoComplete="off"
    className="border-muted-foreground/80 bg-background text-foreground focus-visible:outline-ring dark:border-muted-foreground/60 h-[36px] w-full rounded-sm border px-[10px] text-[14px] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-50"
    type="text"
    {...props}
  />
);

export { Input };
