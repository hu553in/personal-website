import { cn } from "@/lib/utils";

const CodeBlockFrame = ({
  className,
  ...props
}: React.ComponentProps<"div">) => (
  <div
    data-slot="code-block"
    className={cn(
      "group/code-block border-border bg-muted text-foreground has-[>[data-slot=code-block-content]:focus-visible]:outline-ring relative isolate flex w-full min-w-0 flex-col overflow-hidden rounded-md border font-mono text-[12px] has-[>[data-slot=code-block-content]:focus-visible]:outline-2 has-[>[data-slot=code-block-content]:focus-visible]:outline-offset-2",
      className
    )}
    {...props}
  />
);

const CodeBlockActions = ({
  className,
  ...props
}: React.ComponentProps<"div">) => (
  <div
    data-slot="code-block-actions"
    className={cn(
      "absolute inset-e-[10px] top-[10px] z-10 flex shrink-0 items-center gap-1",
      className
    )}
    {...props}
  />
);

const CodeBlockContent = ({
  children,
  className,
  lineNumbers = false,
  ...props
}: React.ComponentProps<"pre"> & {
  lineNumbers?: boolean;
}) => (
  <pre
    data-slot="code-block-content"
    data-numbered={lineNumbers || undefined}
    dir="ltr"
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrollable code blocks must be keyboard reachable (WCAG 2.1.1).
    tabIndex={0}
    className={cn(
      "min-h-0 min-w-0 overflow-x-auto py-3 pr-11 pl-3 text-start font-mono leading-relaxed outline-none data-numbered:[counter-reset:line]",
      className
    )}
    {...props}
  >
    <code
      data-slot="code-block-code"
      className="grid min-h-lh min-w-max content-start in-data-numbered:grid-cols-[auto_1fr]"
    >
      {children}
    </code>
  </pre>
);

const CodeBlockLine = ({
  children,
  className,
  ...props
}: React.ComponentProps<"span">) => {
  // An empty line holds a newline so copying a selection keeps blank lines.
  const empty =
    children === undefined ||
    children === null ||
    children === "" ||
    (Array.isArray(children) && children.length === 0);

  return (
    <span
      data-slot="code-block-line"
      className={cn(
        "before:text-foreground/65 dark:before:text-muted-foreground block min-h-lh before:min-w-[2ch] before:text-end before:tabular-nums in-data-numbered:col-span-2 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:gap-x-3 in-data-numbered:[counter-increment:line] in-data-numbered:before:content-[counter(line)] in-data-numbered:before:select-none in-data-numbered:supports-[content:counter(line)/'']:before:content-[counter(line)/'']",
        className
      )}
      {...props}
    >
      <span data-slot="code-block-line-content" className="min-w-0">
        {empty ? "\n" : children}
      </span>
    </span>
  );
};

export { CodeBlockActions, CodeBlockContent, CodeBlockFrame, CodeBlockLine };
