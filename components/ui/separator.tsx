import { cn } from "@/lib/utils";

const Separator = ({ className }: Readonly<{ className?: string }>) => (
  <hr className={cn("border-black/10 dark:border-white/10", className)} />
);

export { Separator };
