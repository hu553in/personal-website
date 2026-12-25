'use client';

import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

import { usePageLocation } from './use-page-location';

type PageNavigationItem = Readonly<{
  id: string;
  sidebarTitle?: string;
  title: string;
}>;

type PageNavigationProps = Readonly<{
  items: readonly PageNavigationItem[];
  titlePosition?: 'after-home-link' | 'page-start';
}>;

type PageNavigationPanelProps = Readonly<{
  activeId: string | null;
  items: readonly PageNavigationItem[];
  onBackToTop: () => void;
  useSidebarTitle?: boolean;
}>;

const titleTopClassNames = {
  'after-home-link': '[--sidebar-top:clamp(1rem,100dvh-16rem,9.5rem)]',
  'page-start': '[--sidebar-top:clamp(1rem,100dvh-16rem,7.5rem)]',
} as const;

const navigationRowClassName =
  'focus-visible:outline-ring grid min-h-[40px] grid-cols-[16px_minmax(0,1fr)] items-center gap-1 rounded-sm px-[6px] font-mono text-[13px] leading-snug motion-safe:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2';

const findDesktopFocusTarget = (
  desktopNav: HTMLElement,
  active: HTMLElement | null,
  inMobileDialog: boolean
) => {
  if (active instanceof HTMLAnchorElement) {
    const href = active.getAttribute('href');
    if (href) {
      return (
        [...desktopNav.querySelectorAll<HTMLAnchorElement>('a[href]')].find(
          link => link.getAttribute('href') === href
        ) ?? null
      );
    }
  }
  if (inMobileDialog && active instanceof HTMLButtonElement) {
    return desktopNav.querySelector<HTMLElement>('button');
  }
  return (
    desktopNav.querySelector<HTMLElement>('[aria-current="location"]') ??
    desktopNav.querySelector<HTMLElement>('a[href]')
  );
};

const transferMobileFocusToDesktop = (mobileNav: HTMLElement, desktopNav: HTMLElement | null) => {
  if (!desktopNav || getComputedStyle(desktopNav).display === 'none') {
    return false;
  }
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) {
    return false;
  }
  const mobileDialog = document.querySelector('[role="dialog"][aria-label="page sections"]');
  const inMobileDialog = Boolean(mobileDialog?.contains(active));
  if (!inMobileDialog && !mobileNav.contains(active)) {
    return false;
  }
  const target = findDesktopFocusTarget(desktopNav, active, inMobileDialog);
  if (!target) {
    return false;
  }
  target.focus({ preventScroll: true });
  return true;
};

const transferDesktopFocusToMobile = (mobileNav: HTMLElement, desktopNav: HTMLElement | null) => {
  if (
    !desktopNav ||
    getComputedStyle(desktopNav).display !== 'none' ||
    getComputedStyle(mobileNav).display === 'none'
  ) {
    return false;
  }
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !desktopNav.contains(active)) {
    return false;
  }
  const trigger = mobileNav.querySelector<HTMLElement>('button');
  if (!trigger) {
    return false;
  }
  trigger.focus();
  return true;
};

const revealInScrollContainer = (container: HTMLElement, element: HTMLElement) => {
  const row = element.getBoundingClientRect();
  const bounds = container.getBoundingClientRect();
  const innerTop = bounds.top + container.clientTop;
  const innerHeight =
    container.clientHeight > 0
      ? container.clientHeight
      : Math.max(0, bounds.height - container.clientTop);
  const innerBottom = innerTop + innerHeight;
  if (row.top < innerTop) {
    container.scrollTop -= innerTop - row.top;
  } else if (row.bottom > innerBottom) {
    container.scrollTop += row.bottom - innerBottom;
  }
};

const revealCurrentLink = (link: HTMLAnchorElement | null) => {
  const list = link?.closest('ul');
  if (!link || !list) {
    return;
  }
  const reveal = () => {
    const active = document.activeElement;
    const target =
      active instanceof HTMLElement && list.contains(active) && active.matches(':focus-visible')
        ? active
        : link;
    revealInScrollContainer(list, target);
  };
  const onFocusOut = (event: FocusEvent) => {
    if (!(event.relatedTarget instanceof Node) || !list.contains(event.relatedTarget)) {
      revealInScrollContainer(list, link);
    }
  };
  const observer = new ResizeObserver(reveal);
  observer.observe(list);
  list.addEventListener('focusout', onFocusOut);
  reveal();
  return () => {
    observer.disconnect();
    list.removeEventListener('focusout', onFocusOut);
  };
};

const PageNavigationPanel = ({
  activeId,
  items,
  onBackToTop,
  useSidebarTitle = false,
}: PageNavigationPanelProps) => {
  const revealId = activeId ?? items[0]?.id ?? null;

  return (
    <>
      <ul className='min-h-0 overflow-y-auto overscroll-contain py-[4px]' tabIndex={-1}>
        {items.map(item => {
          const isActive = item.id === activeId;
          const visibleTitle =
            useSidebarTitle && item.sidebarTitle ? item.sidebarTitle : item.title;

          return (
            <li key={item.id}>
              <a
                ref={item.id === revealId ? revealCurrentLink : undefined}
                aria-current={isActive ? 'location' : undefined}
                aria-label={visibleTitle === item.title ? undefined : item.title}
                className={cn(
                  navigationRowClassName,
                  isActive
                    ? 'font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
                data-cuelume-select=''
                data-page-navigation-link=''
                href={`#${item.id}`}
                onFocus={event => {
                  if (!event.currentTarget.matches(':focus-visible')) {
                    return;
                  }
                  const list = event.currentTarget.closest('ul');
                  if (list) {
                    revealInScrollContainer(list, event.currentTarget);
                  }
                }}
              >
                <span aria-hidden='true'>
                  {isActive ? <span className='inline-block rotate-90'>↑</span> : null}
                </span>
                <span className='min-w-0 wrap-break-word'>{visibleTitle}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {activeId !== null && (
        <div className='shrink-0 border-t border-black/10 py-[4px] dark:border-white/10'>
          <Button
            className={cn(
              navigationRowClassName,
              'w-full cursor-pointer text-left text-muted-foreground hover:text-foreground'
            )}
            data-cuelume-tap=''
            onClick={onBackToTop}
          >
            <span aria-hidden='true'>↑</span>
            <span>back to top</span>
          </Button>
        </div>
      )}
    </>
  );
};

const PageNavigation = ({ items, titlePosition = 'page-start' }: PageNavigationProps) => {
  const { activeId, navigate } = usePageLocation(items);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMobileStuck, setIsMobileStuck] = useState(false);
  const [skipFinalFocus, setSkipFinalFocus] = useState(false);
  const desktopNavRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileSentinelRef = useRef<HTMLDivElement>(null);
  const focusCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => focusCleanupRef.current?.(), []);

  const navigateTo = (id: string | null, focusTarget: HTMLElement | null) => {
    focusCleanupRef.current?.();
    if (focusTarget) {
      setSkipFinalFocus(true);
      const controller = new AbortController();
      const clearTabIndex = () => {
        focusTarget.removeAttribute('tabindex');
        controller.abort();
        if (focusCleanupRef.current === clearTabIndex) {
          focusCleanupRef.current = null;
        }
      };
      focusCleanupRef.current = clearTabIndex;
      focusTarget.tabIndex = -1;
      focusTarget.addEventListener('blur', clearTabIndex, {
        signal: controller.signal,
      });
      focusTarget.addEventListener('pointerdown', clearTabIndex, {
        capture: true,
        signal: controller.signal,
      });
      focusTarget.focus({ preventScroll: true });
    }
    setIsMobileOpen(false);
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
      event.target instanceof Element ? event.target.closest('a[data-page-navigation-link]') : null;
    if (
      !(link instanceof HTMLAnchorElement) ||
      (link.target && link.target !== '_self') ||
      link.origin !== window.location.origin ||
      link.pathname !== window.location.pathname
    ) {
      return;
    }

    const id = link.hash.slice(1);
    if (!items.some(item => item.id === id)) {
      return;
    }

    event.preventDefault();
    const shouldFocusHeading =
      link.dataset['pageNavigationLink'] === 'focus' ||
      link.closest('[role="dialog"][aria-label="page sections"]') !== null;
    navigateTo(
      id,
      shouldFocusHeading ? document.querySelector<HTMLElement>(`#${CSS.escape(id)} > h2`) : null
    );
  });

  const hasItems = items.length > 0;
  useEffect(() => {
    if (!hasItems) {
      return;
    }

    document.addEventListener('click', onLinkClick);
    return () => document.removeEventListener('click', onLinkClick);
  }, [hasItems]);

  useEffect(() => {
    const mobileNav = mobileNavRef.current;
    const desktopNav = desktopNavRef.current;
    if (!hasItems || !mobileNav) {
      return;
    }

    let isMobileHidden = true;

    const syncStuck = () => {
      if (isMobileHidden) {
        setIsMobileStuck(false);
        return;
      }
      const sentinel = mobileSentinelRef.current;
      setIsMobileStuck(sentinel !== null && sentinel.getBoundingClientRect().top < 0);
    };

    const sync = () => {
      isMobileHidden = getComputedStyle(mobileNav).display === 'none';
      if (isMobileHidden && transferMobileFocusToDesktop(mobileNav, desktopNav)) {
        setSkipFinalFocus(true);
        setIsMobileOpen(false);
      } else if (!isMobileHidden) {
        transferDesktopFocusToMobile(mobileNav, desktopNav);
      }
      const height = isMobileHidden ? 0 : mobileNav.getBoundingClientRect().height;
      document.documentElement.style.setProperty(
        '--page-scroll-padding-top',
        `${String(height)}px`
      );
      syncStuck();
    };

    const onMobileFocusOut = (event: FocusEvent) => {
      if (
        event.relatedTarget === null &&
        getComputedStyle(mobileNav).display === 'none' &&
        desktopNav &&
        getComputedStyle(desktopNav).display !== 'none'
      ) {
        setSkipFinalFocus(true);
        setIsMobileOpen(false);
        findDesktopFocusTarget(desktopNav, null, false)?.focus({
          preventScroll: true,
        });
      }
    };

    const onDesktopFocusOut = (event: FocusEvent) => {
      if (
        event.relatedTarget === null &&
        desktopNav &&
        getComputedStyle(desktopNav).display === 'none' &&
        getComputedStyle(mobileNav).display !== 'none'
      ) {
        mobileNav.querySelector<HTMLElement>('button')?.focus();
      }
    };

    const observer = new ResizeObserver(sync);
    observer.observe(mobileNav);
    observer.observe(document.documentElement);
    mobileNav.addEventListener('focusout', onMobileFocusOut);
    desktopNav?.addEventListener('focusout', onDesktopFocusOut);
    window.addEventListener('scroll', syncStuck, { passive: true });
    sync();
    return () => {
      observer.disconnect();
      mobileNav.removeEventListener('focusout', onMobileFocusOut);
      desktopNav?.removeEventListener('focusout', onDesktopFocusOut);
      window.removeEventListener('scroll', syncStuck);
      document.documentElement.style.removeProperty('--page-scroll-padding-top');
    };
  }, [hasItems]);

  useEffect(() => {
    const mobileNav = mobileNavRef.current;
    if (!isMobileOpen || !mobileNav) {
      return;
    }

    const observer = new IntersectionObserver(entries => {
      const latest = entries.at(-1);
      if (latest && !latest.isIntersecting) {
        if (getComputedStyle(mobileNav).display === 'none') {
          transferMobileFocusToDesktop(mobileNav, desktopNavRef.current);
        }
        setSkipFinalFocus(true);
        setIsMobileOpen(false);
      }
    });
    observer.observe(mobileNav);
    return () => observer.disconnect();
  }, [isMobileOpen]);

  if (!hasItems) {
    return null;
  }

  const handleBackToTop = () => {
    const mobileNav = mobileNavRef.current;
    const header = mobileNav?.closest('main')?.querySelector('header');
    const triggerBottomAtTop =
      mobileNav && header
        ? header.getBoundingClientRect().bottom +
          window.scrollY +
          mobileNav.getBoundingClientRect().height
        : Infinity;
    const triggerFitsAtTop = isMobileOpen && triggerBottomAtTop <= window.innerHeight;
    navigateTo(null, triggerFitsAtTop ? null : document.querySelector('main'));
  };

  return (
    <>
      <nav
        ref={desktopNavRef}
        aria-label='page sections'
        className='absolute inset-y-0 right-[calc(100%+2rem)] hidden w-44 @sidebar/page:block'
      >
        <div
          className={cn(
            'sticky top-(--sidebar-top) flex max-h-[calc(100dvh-var(--sidebar-top)-2rem)] flex-col',
            titleTopClassNames[titlePosition]
          )}
        >
          <PageNavigationPanel
            activeId={activeId}
            items={items}
            onBackToTop={handleBackToTop}
            useSidebarTitle
          />
        </div>
      </nav>

      <div
        aria-hidden='true'
        className='pointer-events-none h-0 @sidebar/page:hidden'
        ref={mobileSentinelRef}
      />

      <nav
        ref={mobileNavRef}
        aria-label='page sections'
        data-stuck={isMobileStuck ? '' : undefined}
        id='mobile-navigation'
        className='sticky top-0 z-20 border-y border-black/10 py-[8px] before:pointer-events-none before:absolute before:-inset-y-px before:left-1/2 before:-z-10 before:hidden before:w-[100cqw] before:-translate-x-1/2 before:border-b before:border-black/10 before:bg-background/85 before:backdrop-blur-md data-stuck:border-transparent data-stuck:before:block @sidebar/page:hidden dark:border-white/10 dark:before:border-white/10'
      >
        <Popover
          open={isMobileOpen}
          onOpenChange={(open, details) => {
            if (open) {
              setSkipFinalFocus(false);
            }
            if (
              (open && details.reason === 'trigger-press') ||
              (!open && details.reason === 'escape-key')
            ) {
              mobileNavRef.current
                ?.querySelector<HTMLElement>('button')
                ?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
            }
            setIsMobileOpen(open);
          }}
          modal={false}
        >
          <PopoverTrigger
            {...(isMobileOpen ? { 'data-cuelume-close': '' } : { 'data-cuelume-open': '' })}
            data-cuelume-emphasis='subtle'
            className='flex min-h-[40px] w-full cursor-pointer -scroll-mt-(--page-scroll-padding-top,0px) scroll-mb-[9px] items-center gap-2 rounded-sm px-[6px] font-mono text-[13px] leading-snug focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
            onFocus={event => {
              if (event.currentTarget.matches(':focus-visible')) {
                event.currentTarget.scrollIntoView({
                  behavior: 'instant',
                  block: 'nearest',
                });
              }
            }}
          >
            <span className='shrink-0 text-muted-foreground'>on this page</span>
            <span className='min-w-0 flex-1 truncate text-right font-medium'>
              {items.find(item => item.id === activeId)?.title}
            </span>
            <HugeiconsIcon
              aria-hidden='true'
              className={cn(
                'size-[14px] shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none',
                isMobileOpen ? 'rotate-180' : undefined
              )}
              icon={ArrowDown01Icon}
              strokeWidth={1.75}
            />
          </PopoverTrigger>
          <PopoverContent
            align='start'
            anchor='#mobile-navigation'
            aria-label='page sections'
            className='flex max-h-[min(50dvh,calc(var(--available-height)-1px))] w-(--anchor-width) flex-col overflow-y-auto *:backface-hidden data-[side=bottom]:border-b data-[side=top]:border-t'
            collisionPadding={0}
            container={globalThis.document?.body}
            finalFocus={skipFinalFocus ? 'none' : 'trigger'}
            initialFocus='none'
            sideOffset={0}
          >
            <PageNavigationPanel activeId={activeId} items={items} onBackToTop={handleBackToTop} />
          </PopoverContent>
        </Popover>
      </nav>
    </>
  );
};

export { PageNavigation };
