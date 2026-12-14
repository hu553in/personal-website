import { MetaLine } from "./meta-line";

const ImageDownloadLinks = ({
  height,
  items,
  width,
}: {
  height: number;
  items: React.ComponentProps<typeof MetaLine>["items"];
  width: number;
}) => (
  <div className="flex flex-col items-start gap-1 min-[24rem]:flex-row min-[24rem]:items-baseline min-[24rem]:gap-2">
    <span className="mono-meta">
      {width} × {height} px
    </span>
    <span aria-hidden="true" className="mono-meta hidden min-[24rem]:inline">
      ·
    </span>
    <MetaLine items={items} />
  </div>
);

export { ImageDownloadLinks };
