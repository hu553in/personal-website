import { MetaLine } from "./meta-line";

const ImageDownloadLinks = ({
  height,
  items,
  width,
}: {
  height: number;
  items: React.ComponentProps<typeof MetaLine>["items"];
  width: number;
}) => {
  const dimensions = `${String(width)} × ${String(height)} px`;

  return (
    <MetaLine
      className="max-[384px]:flex-col max-[384px]:items-start"
      items={[
        { label: dimensions },
        {
          content: <MetaLine className="gap-y-[6px]" items={items} />,
          label: "downloads",
        },
      ]}
    />
  );
};

export { ImageDownloadLinks };
