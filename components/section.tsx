import { cn } from '@/lib/utils';

const Section = ({
  action,
  children,
  heading = 'label',
  id,
  title,
}: Readonly<{
  action?: React.ReactNode;
  children: React.ReactNode;
  heading?: 'label' | 'title';
  id?: string;
  title: string;
}>) => {
  const isTitleHeading = heading === 'title';
  const hasAction = Boolean(action);

  return (
    <section
      id={id}
      className={cn(
        'gap-4 py-10',
        hasAction ? 'grid grid-cols-[auto_minmax(0,1fr)] items-baseline' : 'flex flex-col'
      )}
    >
      <h2
        className={
          isTitleHeading
            ? 'text-[18px] leading-[1.3] font-medium text-foreground outline-none'
            : 'text-[13px] font-medium tracking-wider text-muted-foreground uppercase outline-none'
        }
      >
        {title}
      </h2>
      {hasAction ? (
        <>
          <div className='justify-self-end text-right'>{action}</div>
          <div className='col-span-full flex flex-col gap-4'>{children}</div>
        </>
      ) : (
        children
      )}
    </section>
  );
};

export { Section };
