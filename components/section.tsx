import { cn } from "@/lib/utils";

const Section = ({
  action,
  children,
  heading = "label",
  id,
  title,
}: Readonly<{
  action?: React.ReactNode;
  children: React.ReactNode;
  heading?: "label" | "title";
  id?: string;
  title: string;
}>) => {
  const isTitleHeading = heading === "title";

  return (
    <section
      id={id}
      className={cn(
        "gap-4 py-10",
        action
          ? "grid grid-cols-[auto_minmax(0,1fr)] items-baseline"
          : "flex flex-col"
      )}
    >
      <h2
        className={
          isTitleHeading
            ? "text-foreground text-[18px] leading-[1.3] font-medium outline-none"
            : "text-muted-foreground text-[13px] font-medium tracking-wider uppercase outline-none"
        }
      >
        {title}
      </h2>
      {action ? (
        <>
          <div className="justify-self-end text-right">{action}</div>
          <div className="col-span-full flex flex-col gap-4">{children}</div>
        </>
      ) : (
        children
      )}
    </section>
  );
};

export { Section };
