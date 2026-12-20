const BodyText = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => <p className='text-[15px] leading-relaxed text-foreground/75'>{children}</p>;

export { BodyText };
