import type { Metadata } from "next";

import { BodyText } from "@/components/body-text";
import { Page } from "@/components/page";
import { PageFooter } from "@/components/page-footer";
import { PageHeader } from "@/components/page-header";
import { Separator } from "@/components/ui/separator";

import { createSocialMetadata } from "../metadata";
import { identity, linkedInCoverImage, socialImage } from "../site-data";
import { LinkedInCoverImageEditor } from "./linkedin-cover-image-editor";

const metadataTitle = `${linkedInCoverImage.title} · ${identity.name}`;

export const metadata: Metadata = {
  alternates: {
    canonical: linkedInCoverImage.href,
  },
  description: linkedInCoverImage.description,
  ...createSocialMetadata({
    description: linkedInCoverImage.description,
    image: socialImage,
    title: metadataTitle,
    url: linkedInCoverImage.href,
  }),
  title: metadataTitle,
};

const LinkedInCoverImagePage = () => (
  <Page footer={<PageFooter />}>
    <PageHeader title={linkedInCoverImage.title}>
      <BodyText>{linkedInCoverImage.description}</BodyText>
    </PageHeader>

    <Separator />
    <LinkedInCoverImageEditor />
  </Page>
);

export default LinkedInCoverImagePage;
