import type { Metadata } from "next";
import { Fragment } from "react";

import { BodyText } from "@/components/body-text";
import { MetaLine } from "@/components/meta-line";
import { Page } from "@/components/page";
import { PageFooter } from "@/components/page-footer";
import { PageHeader } from "@/components/page-header";
import { Separator } from "@/components/ui/separator";

import { createSocialMetadata } from "../metadata";
import { PageNavigation } from "../page-navigation";
import { codeRegistry, identity, registrySocialImage } from "../site-data";
import { CometProgressDemo } from "./comet-progress-demo";
import { cometProgressDocumentation } from "./comet-progress-documentation";

const registryLinks = [
  {
    href: codeRegistry.licenseHref,
    label: "license (MIT)",
  },
  {
    href: codeRegistry.githubHref,
    label: "github",
  },
] as const;
const metadataTitle = `${codeRegistry.title} · ${identity.name}`;

const registryItems = [
  {
    content: <CometProgressDemo />,
    id: cometProgressDocumentation.id,
    title: cometProgressDocumentation.title,
  },
] as const;

export const metadata: Metadata = {
  alternates: {
    canonical: codeRegistry.href,
    types: {
      "text/markdown": `${codeRegistry.href}.md`,
    },
  },
  description: codeRegistry.description,
  ...createSocialMetadata({
    description: codeRegistry.description,
    image: registrySocialImage,
    title: metadataTitle,
    url: codeRegistry.href,
  }),
  title: metadataTitle,
};

const RegistryPage = () => (
  <Page footer={<PageFooter markdownHref={`${codeRegistry.href}.md`} />}>
    <PageHeader title={codeRegistry.title}>
      <BodyText>{codeRegistry.description}</BodyText>
      <MetaLine items={registryLinks} />
    </PageHeader>

    <PageNavigation
      items={registryItems.map(({ id, title }) => ({ id, title }))}
      titlePosition="after-home-link"
    />

    <Separator className="@sidebar/page:block hidden" />

    {registryItems.map((item, index) => (
      <Fragment key={item.id}>
        {index > 0 ? <Separator /> : null}
        {item.content}
      </Fragment>
    ))}
  </Page>
);

export default RegistryPage;
