const BodyText = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => (
  <p className="text-foreground/75 text-[15px] leading-relaxed">{children}</p>
);

export { BodyText };
