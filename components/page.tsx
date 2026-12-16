import { cn } from "@/lib/utils";

const Page = ({
  className,
  footer,
  ...props
}: React.ComponentProps<"main"> & Readonly<{ footer?: React.ReactNode }>) => (
  <div className="@container/page w-full">
    <div className="relative mx-auto flex w-full max-w-160 flex-col px-6">
      <main
        {...props}
        className={cn("flex flex-col pt-24 outline-none sm:pt-32", className)}
      />
      {footer}
    </div>
  </div>
);

export { Page };
