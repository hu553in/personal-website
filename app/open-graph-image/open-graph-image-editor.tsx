"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { ImageDownloadLinks } from "@/components/image-download-links";
import { Link } from "@/components/link";
import { Section } from "@/components/section";
import { Field, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { CharacterLimitIndicator } from "@/registry/default/ui/character-limit-indicator";

import { characterLimitIndicatorDocumentation } from "../registry/character-limit-indicator-documentation";
import {
  codeRegistry,
  identity,
  openGraphImage,
  roleDescription,
  socialImage,
} from "../site-data";
import { fields } from "./fields";

const characterLimitIndicatorHref = `${codeRegistry.href}#${characterLimitIndicatorDocumentation.id}`;

const previewDebounceMs = 300;
const loadingIndicatorDelayMs = 250;

const initialCopy = {
  description: roleDescription,
  title: identity.name,
};

const previewUrlFor = (copy: Readonly<typeof initialCopy>) =>
  `${openGraphImage.href}/image.png?${new URLSearchParams(copy)}`;

const initialPreviewUrl = previewUrlFor(initialCopy);

type ActivePreviewState = Readonly<{
  status: "error" | "loaded" | "loading" | "slow";
  url: string;
}>;

const OpenGraphImageEditor = () => {
  const [copy, setCopy] = useState(initialCopy);
  const [previewCopy, setPreviewCopy] = useState(initialCopy);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [activeState, setActiveState] = useState<ActivePreviewState>({
    status: "loading",
    url: initialPreviewUrl,
  });
  const activeImageRef = useRef<HTMLImageElement>(null);

  const url = previewUrlFor(previewCopy);
  const downloadUrl = previewUrlFor(copy);

  useEffect(() => {
    if (downloadUrl === url) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPreviewCopy(copy);
      setActiveState({ status: "loading", url: downloadUrl });
    }, previewDebounceMs);
    return () => window.clearTimeout(timer);
  }, [copy, downloadUrl, url]);

  const isError = activeState.url === url && activeState.status === "error";
  const isSlow = activeState.url === url && activeState.status === "slow";
  const isPending =
    activeState.url !== url ||
    activeState.status === "loading" ||
    activeState.status === "slow";
  const showPrevious = loadedUrl !== null && loadedUrl !== url && isPending;
  let statusText = "";
  if (isSlow) {
    statusText = showPrevious ? "Updating preview…" : "Loading preview…";
  }

  useEffect(() => {
    if (activeState.url !== url || activeState.status !== "loading") {
      return;
    }

    const image = activeImageRef.current;
    if (image?.complete) {
      if (image.naturalWidth > 0) {
        setLoadedUrl(url);
        setActiveState({ status: "loaded", url });
      } else {
        setLoadedUrl(null);
        setActiveState({ status: "error", url });
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setActiveState((current) =>
        current.url === url && current.status === "loading"
          ? { status: "slow", url }
          : current
      );
    }, loadingIndicatorDelayMs);
    return () => window.clearTimeout(timer);
  }, [activeState.status, activeState.url, url]);

  return (
    <>
      <Section title="preview">
        <figure
          aria-label="Open Graph image preview at 1200 by 630 pixels"
          className="w-full overflow-hidden border border-black/10 dark:border-white/10"
          style={{ viewTransitionName: "og-preview" }}
        >
          <div className="relative aspect-1200/630 w-full">
            {showPrevious ? (
              <Image
                alt=""
                aria-hidden="true"
                className="absolute inset-0 block size-full"
                height={socialImage.height}
                loading="eager"
                src={loadedUrl}
                unoptimized
                width={socialImage.width}
              />
            ) : null}
            {isError ? (
              <div className="flex size-full overflow-y-auto p-[16px] text-center">
                <p className="mono-meta m-auto" role="alert">
                  Unable to load the preview.{" "}
                  <Link href={url}>Try opening the image</Link>.
                </p>
              </div>
            ) : (
              <Image
                key={url}
                ref={activeImageRef}
                alt={`${previewCopy.title}, ${previewCopy.description}`}
                className={
                  showPrevious
                    ? "pointer-events-none absolute inset-0 block size-full opacity-0"
                    : "absolute inset-0 block size-full"
                }
                height={socialImage.height}
                loading="eager"
                onError={() => {
                  setLoadedUrl(null);
                  setActiveState({ status: "error", url });
                }}
                onLoad={() => {
                  setLoadedUrl(url);
                  setActiveState({ status: "loaded", url });
                }}
                src={url}
                unoptimized
                width={socialImage.width}
              />
            )}
          </div>
        </figure>
        <div className="@container">
          <div className="relative flex flex-col items-start gap-x-[16px] gap-y-1 @min-[400px]:flex-row @min-[400px]:items-start @min-[400px]:justify-between">
            <ImageDownloadLinks
              height={socialImage.height}
              items={[
                {
                  href: `${downloadUrl}&download=1`,
                  label: "download PNG",
                },
              ]}
              width={socialImage.width}
            />
            <output
              aria-live="polite"
              className="mono-meta whitespace-nowrap @max-[400px]:absolute @max-[400px]:top-full @max-[400px]:left-0 @max-[400px]:mt-[2px] @max-[400px]:leading-snug @min-[400px]:min-w-[17ch] @min-[400px]:text-right"
            >
              {statusText}
            </output>
          </div>
        </div>
      </Section>
      <Separator />
      <Section
        action={
          <Link
            className="mono-meta leading-snug"
            href={characterLimitIndicatorHref}
          >
            {characterLimitIndicatorDocumentation.title}
          </Link>
        }
        title="text"
      >
        <FieldSet legend="Open Graph image text">
          {fields.map((field) => (
            <Field key={field.key} label={field.label}>
              <div className="relative">
                <Input
                  className="pr-[36px]"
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
                <CharacterLimitIndicator
                  className="absolute top-1/2 right-[4px] -translate-y-1/2"
                  currentLength={copy[field.key].length}
                  maxLength={field.maxLength}
                />
              </div>
            </Field>
          ))}
        </FieldSet>
      </Section>
    </>
  );
};

export { OpenGraphImageEditor };
