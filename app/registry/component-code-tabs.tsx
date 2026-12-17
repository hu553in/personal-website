"use client";

import { Link } from "@/components/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { play } from "@/lib/sounds";

type ComponentCodeTabsProps = Readonly<{
  installBlock: React.ReactNode;
  sourceHref: string;
  title: string;
  usageBlock: React.ReactNode;
}>;

const ComponentCodeTabs = ({
  installBlock,
  sourceHref,
  title,
  usageBlock,
}: ComponentCodeTabsProps) => (
  <Tabs
    defaultValue="install"
    hiddenUntilFound
    onValueChange={(next, details) => {
      if (details.reason === "list-navigation" && next !== null) {
        play("select", {
          direction: next === "use" ? "forward" : "back",
          input: "keyboard",
        });
      }
    }}
  >
    <div className="flex items-center justify-between gap-4">
      <TabsList aria-label={`${title} code`}>
        <TabsTrigger data-cuelume-select="" value="install">
          install
        </TabsTrigger>
        <TabsTrigger data-cuelume-select="" value="use">
          use
        </TabsTrigger>
      </TabsList>
      <Link
        aria-label={`${title} source`}
        className="mono-meta leading-snug whitespace-nowrap"
        href={sourceHref}
      >
        source
      </Link>
    </div>
    <TabsContent value="install">{installBlock}</TabsContent>
    <TabsContent value="use">{usageBlock}</TabsContent>
  </Tabs>
);

export { ComponentCodeTabs };
