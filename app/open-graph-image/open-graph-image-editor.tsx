"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

import { ImageDownloadLinks } from "@/components/image-download-links";
import { Link } from "@/components/link";
import { Section } from "@/components/section";
import { Field, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

import {
  identity,
  openGraphImage,
  roleDescription,
  socialImage,
} from "../site-data";
import { fields } from "./fields";

const OpenGraphImageEditor = () => {
  const [copy, setCopy] = useState({
    description: roleDescription,
    title: identity.name,
  });
  const [previewCopy, setPreviewCopy] = useState(copy);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setPreviewCopy(copy);
    }, 300);
    return () => clearTimeout(timer);
  }, [copy]);
  const url = `${openGraphImage.href}/image.png?${new URLSearchParams(previewCopy)}`;
  const downloadUrl = `${openGraphImage.href}/image.png?${new URLSearchParams(copy)}`;

  return (
    <>
      <Section title="preview">
        <figure
          aria-label="Open Graph image preview at 1200 by 630 pixels"
          style={{ viewTransitionName: "og-preview" }}
          className="w-full overflow-hidden border border-black/10 dark:border-white/10"
        >
          <Image
            key={url}
            unoptimized
            src={url}
            alt={`${previewCopy.title}, ${previewCopy.description}`}
            width={socialImage.width}
            height={socialImage.height}
            className="h-auto w-full"
            onError={() => setFailedUrl(url)}
            onLoad={() =>
              setFailedUrl((current) => (current === url ? null : current))
            }
          />
        </figure>
        <ImageDownloadLinks
          width={socialImage.width}
          height={socialImage.height}
          items={[
            {
              href: `${downloadUrl}&download=1`,
              label: "download PNG",
            },
          ]}
        />
        {failedUrl === url ? (
          <p role="alert" className="mono-meta">
            Unable to load the preview.{" "}
            <Link href={url}>Try opening the image</Link>.
          </p>
        ) : null}
      </Section>
      <Separator />
      <Section title="text">
        <FieldSet legend="Open Graph image text">
          {fields.map((field) => (
            <Field key={field.key} label={field.label}>
              <Input
                name={field.key}
                maxLength={field.maxLength}
                value={copy[field.key]}
                onValueChange={(value) =>
                  setCopy((current) => ({
                    ...current,
                    [field.key]: value,
                  }))
                }
              />
            </Field>
          ))}
        </FieldSet>
      </Section>
    </>
  );
};

export { OpenGraphImageEditor };
