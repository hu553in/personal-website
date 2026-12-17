"use client";

import * as TabsPrimitive from "@ui-sdk/react/tabs";

import { buttonClassName } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type TabsProps = Omit<
  React.ComponentProps<typeof TabsPrimitive.Tabs>,
  "className"
> & {
  className?: string;
};

const Tabs = ({ className, ...props }: TabsProps) => (
  <TabsPrimitive.Tabs className={cn("flex flex-col", className)} {...props} />
);

type TabsListProps = Omit<
  React.ComponentProps<typeof TabsPrimitive.TabsList>,
  "className"
> & {
  className?: string;
};

const TabsList = ({ className, ...props }: TabsListProps) => (
  <TabsPrimitive.TabsList
    className={cn(
      "border-border bg-muted text-foreground/65 dark:text-muted-foreground inline-flex h-[32px] w-fit items-center rounded-md border p-[2px]",
      className
    )}
    {...props}
  />
);

type TabsTriggerProps = Omit<
  React.ComponentProps<typeof TabsPrimitive.TabsTab>,
  "className"
> & {
  className?: string;
};

const TabsTrigger = ({ className, ...props }: TabsTriggerProps) => (
  <TabsPrimitive.TabsTab
    className={cn(
      buttonClassName,
      "text-foreground/65 dark:text-muted-foreground hover:text-foreground data-selected:border-muted-foreground/85 dark:data-selected:border-muted-foreground/70 data-selected:bg-background data-selected:text-foreground inline-flex h-full cursor-pointer touch-manipulation items-center justify-center rounded-sm border border-transparent px-2.5 font-mono text-[13px] leading-none font-medium whitespace-nowrap forced-colors:data-selected:underline",
      className
    )}
    {...props}
  />
);

type TabsContentProps = Omit<
  React.ComponentProps<typeof TabsPrimitive.TabsPanel>,
  "className"
> & {
  className?: string;
};

const TabsContent = ({ className, ...props }: TabsContentProps) => (
  <TabsPrimitive.TabsPanel
    className={cn(
      "focus-visible:outline-ring min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 data-selected:mt-2",
      className
    )}
    {...props}
  />
);

export { Tabs, TabsContent, TabsList, TabsTrigger };
