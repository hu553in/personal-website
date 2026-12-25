const InlineCode = ({ children }: Readonly<{ children: string }>) => (
  <code className='inline-block rounded-[0.35em] bg-muted/60 px-[0.4em] py-px align-[0.04em] font-mono text-[0.875em] leading-tight whitespace-nowrap text-foreground/90 ring-1 ring-black/10 ring-inset dark:ring-white/10'>
    {children}
  </code>
);

export { InlineCode };
