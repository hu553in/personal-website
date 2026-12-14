"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { usePageLocation } from "./use-page-location";

type PageNavigationItem = Readonly<{
  id: string;
  title: string;
}>;

type PageNavigationProps = Readonly<{
  items: readonly PageNavigationItem[];
  titlePosition?: "after-home-link" | "page-start";
}>;

type PageNavigationPanelProps = Readonly<{
  activeId: string | null;
  items: readonly PageNavigationItem[];
  onBackToTop: () => void;
}>;

const titleTopClassNames = {
  "after-home-link": "[--sidebar-top:clamp(1rem,100dvh-16rem,9.5rem)]",
  "page-start": "[--sidebar-top:clamp(1rem,100dvh-16rem,7.5rem)]",
} as const;

const navigationRowClassName =
  "focus-visible:outline-ring grid min-h-10 grid-cols-[1rem_minmax(0,1fr)] items-center gap-1 rounded-sm px-0.5 font-mono text-[13px] leading-snug transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2";

const revealCurrentLink = (link: HTMLAnchorElement | null) => {
  const list = link?.closest("ul");
  if (!link || !list) {
    return;
  }
  const reveal = () => {
    const row = link.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (row.top < bounds.top) {
      list.scrollTop -= bounds.top - row.top;
    } else if (row.bottom > bounds.bottom) {
      list.scrollTop += row.bottom - bounds.bottom;
    }
  };
  const observer = new ResizeObserver(reveal);
  observer.observe(list);
  reveal();
  return () => observer.disconnect();
};

const PageNavigationPanel = ({
  activeId,
  items,
  onBackToTop,
}: PageNavigationPanelProps) => (
  <>
    <ul className="min-h-0 overflow-y-auto overscroll-contain py-1">
      {items.map((item) => {
        const isActive = item.id === activeId;

        return (
          <li key={item.id}>
            <a
              ref={isActive ? revealCurrentLink : undefined}
              aria-current={isActive ? "location" : undefined}
              className={cn(
                navigationRowClassName,
                isActive
                  ? "text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
              data-cuelume-toggle="tick"
              data-page-navigation-link=""
              href={`#${item.id}`}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) {
                  event.currentTarget.scrollIntoView({
                    behavior: "instant",
                    block: "nearest",
                  });
                }
              }}
            >
              <span aria-hidden="true">
                {isActive ? (
                  <span className="inline-block rotate-90">↑</span>
                ) : null}
              </span>
              <span className="min-w-0 wrap-break-word">{item.title}</span>
            </a>
          </li>
        );
      })}
    </ul>
    {activeId !== null && (
      <div className="shrink-0 border-t border-black/10 py-1 dark:border-white/10">
        <Button
          className={cn(
            navigationRowClassName,
            "text-muted-foreground hover:text-foreground w-full cursor-pointer text-left"
          )}
          data-cuelume-toggle="tick"
          onClick={onBackToTop}
        >
          <span aria-hidden="true">↑</span>
          <span>back to top</span>
        </Button>
      </div>
    )}
  </>
);

const PageNavigation = ({
  items,
  titlePosition = "page-start",
}: PageNavigationProps) => {
  const { activeId, navigate } = usePageLocation(items);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const navigateTo = (id: string | null, focusTarget: HTMLElement | null) => {
    setIsMobileOpen(false);
    if (focusTarget) {
      focusTarget.tabIndex = -1;
      focusTarget.focus({ preventScroll: true });
      focusTarget.removeAttribute("tabindex");
    }
    navigate(id);
  };
  const onLinkClick = useEffectEvent((event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    const link =
      event.target instanceof Element
        ? event.target.closest("a[data-page-navigation-link]")
        : null;
    if (
      !(link instanceof HTMLAnchorElement) ||
      (link.target && link.target !== "_self") ||
      link.origin !== window.location.origin ||
      link.pathname !== window.location.pathname
    ) {
      return;
    }

    const id = link.hash.slice(1);
    if (!items.some((item) => item.id === id)) {
      return;
    }

    event.preventDefault();
    navigateTo(
      id,
      link.dataset["pageNavigationLink"] === "focus"
        ? document.querySelector<HTMLElement>(`#${CSS.escape(id)} > h2`)
        : null
    );
  });

  const hasItems = items.length > 0;
  useEffect(() => {
    if (!hasItems) {
      return;
    }

    document.addEventListener("click", onLinkClick);
    return () => document.removeEventListener("click", onLinkClick);
  }, [hasItems]);

  if (!hasItems) {
    return null;
  }

  const panel = (
    <PageNavigationPanel
      activeId={activeId}
      items={items}
      onBackToTop={() =>
        navigateTo(null, isMobileOpen ? null : document.querySelector("main"))
      }
    />
  );

  return (
    <>
      <nav
        aria-label="page sections"
        className="sidebar:block absolute inset-y-0 right-[calc(100%+2rem)] hidden w-44"
      >
        <div
          className={cn(
            "sticky top-(--sidebar-top) flex max-h-[calc(100dvh-var(--sidebar-top)-2rem)] flex-col",
            titleTopClassNames[titlePosition]
          )}
        >
          {panel}
        </div>
      </nav>

      <nav
        aria-label="page sections"
        id="mobile-navigation"
        className="bg-background sidebar:hidden sticky top-0 z-20 border-t border-black/10 py-2 dark:border-white/10"
      >
        <Popover
          open={isMobileOpen}
          onOpenChange={setIsMobileOpen}
          modal={false}
        >
          <PopoverTrigger
            data-cuelume-toggle="toggle"
            className="focus-visible:outline-ring flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-sm px-0.5 font-mono text-[13px] focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <span className="text-muted-foreground shrink-0">on this page</span>
            <span className="min-w-0 flex-1 truncate text-right font-medium">
              {items.find((item) => item.id === activeId)?.title}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "text-muted-foreground size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                isMobileOpen ? "rotate-180" : undefined
              )}
              strokeWidth={1.5}
            />
          </PopoverTrigger>
          <PopoverContent
            align="start"
            anchor="#mobile-navigation"
            aria-label="page sections"
            className="flex max-h-[min(50dvh,var(--available-height))] w-(--anchor-width) flex-col overflow-y-auto border-t *:backface-hidden data-[side=bottom]:border-b"
            collisionPadding={0}
            initialFocus="none"
            sideOffset={0}
          >
            {panel}
          </PopoverContent>
        </Popover>
      </nav>
    </>
  );
};

export { PageNavigation };
