import type { Metadata } from "next";

import { BodyText } from "@/components/body-text";
import { Page } from "@/components/page";
import { PageFooter } from "@/components/page-footer";
import { PageHeader } from "@/components/page-header";
import { Separator } from "@/components/ui/separator";

import { createSocialMetadata } from "../metadata";
import { identity, openGraphImage, socialImage } from "../site-data";
import { OpenGraphImageEditor } from "./open-graph-image-editor";

const title = `${openGraphImage.title} · ${identity.name}`;

export const metadata: Metadata = {
  alternates: {
    canonical: openGraphImage.href,
  },
  description: openGraphImage.description,
  ...createSocialMetadata({
    description: openGraphImage.description,
    image: socialImage,
    title,
    url: openGraphImage.href,
  }),
  title,
};

const OpenGraphImagePage = () => (
  <Page footer={<PageFooter />}>
    <PageHeader title={openGraphImage.title}>
      <BodyText>{openGraphImage.description}</BodyText>
    </PageHeader>
    <Separator />
    <OpenGraphImageEditor />
  </Page>
);

export default OpenGraphImagePage;
