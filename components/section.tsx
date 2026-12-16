const Section = ({
  children,
  id,
  title,
}: Readonly<{
  children: React.ReactNode;
  id?: string;
  title: string;
}>) => (
  <section id={id} className="flex flex-col gap-4 py-10">
    <h2 className="text-muted-foreground text-[13px] font-medium tracking-wider uppercase outline-none">
      {title}
    </h2>
    {children}
  </section>
);

export { Section };
