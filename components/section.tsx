const Section = ({
  children,
  id,
  title,
}: Readonly<{
  children: React.ReactNode;
  id?: string;
  title: string;
}>) => (
  <section
    id={id}
    className="sidebar:scroll-mt-0 flex scroll-mt-14.25 flex-col gap-4 py-10"
  >
    <h2 className="text-muted-foreground text-[13px] font-medium tracking-wider uppercase">
      {title}
    </h2>
    {children}
  </section>
);

export { Section };
