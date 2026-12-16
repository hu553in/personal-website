import { Separator } from "@/components/ui/separator";

import { MetaLine } from "./meta-line";

const PageFooter = ({
  markdownHref,
}: Readonly<{
  markdownHref?: string;
}>) => {
  const items = [
    { href: "/DESIGN.md", label: "DESIGN.md" },
    ...(markdownHref
      ? [{ href: markdownHref, label: markdownHref.slice(1) }]
      : []),
    { href: "/llms.txt", label: "llms.txt" },
  ];

  return (
    <footer className="pb-24 sm:pb-32">
      <Separator />
      <div className="pt-10">
        <MetaLine className="gap-y-[6px]" items={items} />
      </div>
    </footer>
  );
};

export { PageFooter };
