import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { Link } from './link';

type MetaLineItem =
  | Readonly<{
      content: React.ReactNode;
      label: string;
    }>
  | Readonly<{
      ariaLabel?: string;
      disabled?: boolean;
      label: string;
      onClick: () => Promise<void>;
    }>
  | Readonly<{
      ariaLabel?: string;
      href: string;
      label: string;
    }>
  | Readonly<{
      label: string;
    }>;

const MetaLineValue = ({ item }: Readonly<{ item: MetaLineItem }>) => {
  if ('content' in item) {
    return item.content;
  }

  if ('onClick' in item) {
    const handleClick = item.onClick;

    return (
      <Button
        aria-label={item.ariaLabel}
        className='group whitespace-nowrap hover:text-foreground data-disabled:cursor-wait'
        disabled={item.disabled ?? false}
        focusableWhenDisabled
        onClick={handleClick}
        pendingAnnouncement=''
      >
        <span className='group-data-disabled:opacity-50'>{item.label}</span>
      </Button>
    );
  }

  if ('href' in item) {
    return (
      <Link aria-label={item.ariaLabel} href={item.href} variant='quiet'>
        {item.label}
      </Link>
    );
  }

  return <span>{item.label}</span>;
};

const MetaLine = ({
  className,
  items,
}: Readonly<{
  className?: string;
  items: readonly MetaLineItem[];
}>) => (
  <span
    className={cn(
      'mx-[-6px] flex flex-wrap items-baseline gap-x-[calc(1ch+2*var(--meta-space))] gap-y-0.5 overflow-x-clip px-[6px] mono-meta [--meta-space:8px]',
      className
    )}
  >
    {items.map((item, index) => (
      <span key={item.label} className='relative max-w-full'>
        {index > 0 ? (
          <span
            aria-hidden='true'
            className='pointer-events-none absolute inset-e-[calc(100%+var(--meta-space))] top-0 select-none'
          >
            ·
          </span>
        ) : null}
        <MetaLineValue item={item} />
      </span>
    ))}
  </span>
);

export { MetaLine };
