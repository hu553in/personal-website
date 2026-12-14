import { buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const linkClassNames = {
  inline:
    "underline underline-offset-4 decoration-black/25 hover:text-foreground hover:decoration-foreground dark:decoration-white/30 dark:hover:decoration-foreground",
  quiet: "hover:text-foreground",
} as const;

const inlineLinkClassName = cn(buttonClassName, linkClassNames.inline);

type LinkProps = React.ComponentProps<"a"> & {
  variant?: keyof typeof linkClassNames;
};

const Link = ({
  children,
  className,
  href,
  target,
  variant = "inline",
  ...props
}: LinkProps) => {
  const isExternal = href?.startsWith("http");
  const opensInNewTab = isExternal || target === "_blank";

  return (
    <a
      {...props}
      className={cn(buttonClassName, linkClassNames[variant], className)}
      href={href}
      data-cuelume-toggle="tick"
      rel={opensInNewTab ? "noreferrer" : undefined}
      target={opensInNewTab ? "_blank" : target}
    >
      {children}
    </a>
  );
};

export { inlineLinkClassName, Link };
