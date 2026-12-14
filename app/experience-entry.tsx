import { MetaLine } from "@/components/meta-line";

import type { volunteer, work } from "./profile-data";

const ExperienceEntry = ({
  children,
  entry,
}: Readonly<{
  children: React.ReactNode;
  entry: (typeof work)[number] | (typeof volunteer)[number];
}>) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2 sm:gap-y-1">
      <h3 className="text-[15px] font-medium">{entry.title}</h3>
      <span className="flex items-baseline gap-2 whitespace-nowrap">
        <span className="mono-meta">{entry.role}</span>
        <span aria-hidden="true" className="mono-meta hidden sm:inline">
          ·
        </span>
      </span>
      <MetaLine
        items={[
          { label: entry.period },
          ...("site" in entry ? [entry.site] : []),
        ]}
      />
    </div>
    {children}
  </div>
);

export { ExperienceEntry };
