const BodyText = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => (
  <p className="text-muted-foreground text-[15px] leading-relaxed">
    {children}
  </p>
);

export { BodyText };
