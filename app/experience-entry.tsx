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
      <MetaLine
        className="max-sm:flex-col max-sm:items-start"
        items={[
          { label: entry.role },
          {
            content: (
              <MetaLine
                items={[
                  { label: entry.period },
                  ...("site" in entry ? [entry.site] : []),
                ]}
              />
            ),
            label: entry.period,
          },
        ]}
      />
    </div>
    {children}
  </div>
);

export { ExperienceEntry };
