import { Button } from "@/components/ui/button";

import { Link } from "./link";

type MetaLineItem = Readonly<{
  ariaLabel?: string;
  disabled?: boolean;
  href?: string;
  label: string;
  onClick?: () => Promise<void>;
}>;

const MetaLineValue = ({ item }: Readonly<{ item: MetaLineItem }>) => {
  if (item.onClick) {
    const handleClick = item.onClick;

    return (
      <Button
        aria-label={item.ariaLabel}
        className="hover:text-foreground whitespace-nowrap disabled:cursor-wait disabled:opacity-50"
        disabled={item.disabled ?? false}
        onClick={handleClick}
        pendingAnnouncement=""
      >
        {item.label}
      </Button>
    );
  }

  if (item.href) {
    return (
      <Link aria-label={item.ariaLabel} href={item.href} variant="quiet">
        {item.label}
      </Link>
    );
  }

  return <span>{item.label}</span>;
};

const MetaLine = ({ items }: Readonly<{ items: readonly MetaLineItem[] }>) => (
  <span className="mono-meta flex flex-wrap items-baseline gap-x-2 gap-y-1">
    {items.map((item, index) => (
      <span key={item.label} className="flex items-baseline gap-2">
        {index > 0 ? <span aria-hidden="true">·</span> : null}
        <MetaLineValue item={item} />
      </span>
    ))}
  </span>
);

export { MetaLine };
