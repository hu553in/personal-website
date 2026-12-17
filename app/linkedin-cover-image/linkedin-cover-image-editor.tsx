"use client";

import { useRef, useState } from "react";

import { ImageDownloadLinks } from "@/components/image-download-links";
import { Link } from "@/components/link";
import { Section } from "@/components/section";
import { Field, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { play } from "@/lib/sounds";
import { cn } from "@/lib/utils";
import { CharacterLimitIndicator } from "@/registry/default/ui/character-limit-indicator";

import { characterLimitIndicatorDocumentation } from "../registry/character-limit-indicator-documentation";
import { codeRegistry } from "../site-data";

const characterLimitIndicatorHref = `${codeRegistry.href}#${characterLimitIndicatorDocumentation.id}`;

const coverImageSize = {
  height: 396,
  width: 1584,
} as const;

// Export geometry stays in pixels regardless of the browser's base font size.
const coverPaddingClassName = "pl-[330px]";
const coverGroupGapClassName = "gap-[24px]";
const coverHeadingGapClassName = "gap-[6px]";
const coverDetailsGapClassName = "gap-[7px]";

const exportScales = [1, 2] as const;
type ExportScale = (typeof exportScales)[number];
const coverImageAriaDimensions = `${String(coverImageSize.width)} by ${String(coverImageSize.height)} pixels`;

const initialCopy = {
  expertise: "9+ years of experience",
  role: "Senior Software Engineer",
  specialty: "Backend & Full-Stack",
  stack: "Go, Java/Kotlin, TypeScript, React",
  website: "hu553in.dev",
} as const;

type CoverImageCopy = Record<keyof typeof initialCopy, string>;

const fields = [
  { key: "role", maxLength: 60 },
  { key: "specialty", maxLength: 70 },
  { key: "expertise", maxLength: 160 },
  { key: "stack", maxLength: 160 },
  { key: "website", maxLength: 160 },
] as const;

const fonts = [
  {
    family: "Exposure",
    url: "/fonts/Exposure-205TF-EXPO-10.woff2",
    weight: "400 500",
  },
  {
    family: "OpenRunde",
    url: "/fonts/OpenRunde-Regular.woff2",
    weight: "400",
  },
  {
    family: "OpenRunde",
    url: "/fonts/OpenRunde-Medium.woff2",
    weight: "500",
  },
] as const;

let exportFontCss: string | undefined;

const loadDomToPng = async () => {
  const { domToPng } = await import("modern-screenshot");

  return domToPng;
};

const blobToDataUrl = (blob: Blob) =>
  // oxlint-disable-next-line promise/avoid-new -- FileReader exposes only callbacks.
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener(
      "load",
      () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
          return;
        }

        reject(new Error("Could not read a font for PNG export."));
      },
      { once: true }
    );
    reader.addEventListener(
      "error",
      () =>
        reject(
          reader.error ?? new Error("Could not read a font for PNG export.")
        ),
      { once: true }
    );
    reader.readAsDataURL(blob);
  });

const loadExportFontCss = async () => {
  const rules = await Promise.all(
    fonts.map(async ({ family, url, weight }) => {
      const response = await fetch(url, { cache: "force-cache" });

      if (!response.ok) {
        throw new Error(`Could not load ${family} for PNG export.`);
      }

      const dataUrl = await blobToDataUrl(await response.blob());

      return `@font-face { font-family: "${family}"; src: url("${dataUrl}") format("woff2"); font-style: normal; font-weight: ${weight}; font-display: block; }`;
    })
  );

  return rules.join("\n");
};

const getExportFontCss = async () => {
  exportFontCss ??= await loadExportFontCss();

  return exportFontCss;
};

const downloadDataUrl = (dataUrl: string, scale: ExportScale) => {
  const link = document.createElement("a");

  link.download = `ruslan-khasanshin-linkedin-cover-image${scale === 2 ? "-2x" : ""}.png`;
  link.href = dataUrl;
  document.body.append(link);
  link.click();
  link.remove();
};

const LinkedInCoverImageEditor = () => {
  const [copy, setCopy] = useState<CoverImageCopy>(initialCopy);
  const [exportStatus, setExportStatus] = useState("");
  const [rendering, setRendering] = useState(false);
  const coverImageRef = useRef<HTMLDivElement>(null);

  const updateCopy = (key: keyof CoverImageCopy, value: string) => {
    setExportStatus("");
    setCopy((currentCopy) => ({ ...currentCopy, [key]: value }));
  };

  const downloadPng = async (scale: ExportScale) => {
    const coverImage = coverImageRef.current;

    if (!coverImage || rendering) {
      return;
    }

    setRendering(true);
    setExportStatus(`Preparing ${String(scale)}x PNG…`);

    try {
      await document.fonts.ready;
      const [domToPng, fontCss] = await Promise.all([
        loadDomToPng(),
        getExportFontCss(),
      ]);
      const dataUrl = await domToPng(coverImage, {
        backgroundColor: "#080808",
        font: {
          cssText: fontCss,
        },
        height: coverImageSize.height,
        scale,
        style: {
          transform: "none",
          transformOrigin: "top left",
        },
        width: coverImageSize.width,
      });

      downloadDataUrl(dataUrl, scale);
      play("success");
      setExportStatus(`Downloaded ${String(scale)}x PNG.`);
    } catch (error) {
      console.error("Unable to export PNG:", error);
      setExportStatus("Unable to download PNG. Try again.");
    }

    setRendering(false);
  };

  return (
    <>
      <Section title="preview">
        <figure
          aria-label={`LinkedIn cover image preview at ${coverImageAriaDimensions}`}
          className="w-full overflow-hidden border border-black/10 dark:border-white/10"
          style={{ viewTransitionName: "linkedin-preview" }}
        >
          <div
            className="w-full"
            style={{
              aspectRatio: `${coverImageSize.width} / ${coverImageSize.height}`,
            }}
          >
            <svg
              aria-hidden="true"
              className="block size-full"
              preserveAspectRatio="xMinYMin meet"
              viewBox={`0 0 ${String(coverImageSize.width)} ${String(coverImageSize.height)}`}
            >
              <foreignObject
                height={coverImageSize.height}
                width={coverImageSize.width}
              >
                <div
                  ref={coverImageRef}
                  className={cn(
                    "flex overflow-hidden bg-[#080808] text-[#fafaf8] antialiased",
                    coverPaddingClassName
                  )}
                  style={{
                    background:
                      "linear-gradient(61deg, #171717 0%, #171717 31%, transparent 31.08%), linear-gradient(112deg, #141414 0%, #0a0a0a 46%, #050505 100%)",
                    height: coverImageSize.height,
                    width: coverImageSize.width,
                  }}
                >
                  <div
                    className={cn(
                      "mx-auto my-auto flex w-fit max-w-full min-w-0 flex-col",
                      coverGroupGapClassName
                    )}
                  >
                    <div
                      className={cn(
                        "flex flex-col text-[#fafaf8]",
                        coverHeadingGapClassName
                      )}
                    >
                      <p className="max-w-full font-[Exposure,'Arial_Narrow',Arial,sans-serif] text-[70px] leading-[0.96] font-medium tracking-[-0.028em] text-balance whitespace-nowrap [font-optical-sizing:auto]">
                        {copy.role}
                      </p>

                      <p className="max-w-full font-[Exposure,'Arial_Narrow',Arial,sans-serif] text-[59px] leading-[0.98] font-medium tracking-[-0.026em] text-balance whitespace-nowrap [font-optical-sizing:auto]">
                        {copy.specialty}
                      </p>
                    </div>

                    <div
                      className={cn(
                        "flex flex-col text-[#d4d4d1]",
                        coverDetailsGapClassName
                      )}
                    >
                      <p className="max-w-full text-[24px] leading-[1.2] font-medium whitespace-nowrap">
                        {copy.expertise}
                      </p>
                      <p className="max-w-full text-[24px] leading-[1.2] font-medium whitespace-nowrap">
                        {copy.stack}
                      </p>
                    </div>

                    <p className="max-w-full text-[24px] leading-[1.2] font-medium whitespace-nowrap text-[#fafaf8]">
                      {copy.website}
                    </p>
                  </div>
                </div>
              </foreignObject>
            </svg>
          </div>
        </figure>

        <div className="relative">
          <ImageDownloadLinks
            width={coverImageSize.width}
            height={coverImageSize.height}
            items={exportScales.map((scale) => ({
              disabled: rendering,
              label: `download ${String(scale)}x`,
              onClick: () => downloadPng(scale),
            }))}
          />
          <output
            aria-live="polite"
            className="mono-meta absolute top-full left-0 mt-[2px] leading-snug"
          >
            {exportStatus}
          </output>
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
        <FieldSet legend="LinkedIn cover image text">
          {fields.map((field) => (
            <Field key={field.key} label={field.key}>
              <div className="relative">
                <Input
                  className="pr-[36px]"
                  disabled={rendering}
                  inputMode={field.key === "website" ? "url" : "text"}
                  maxLength={field.maxLength}
                  name={field.key}
                  onValueChange={(value) => updateCopy(field.key, value)}
                  value={copy[field.key]}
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

export { LinkedInCoverImageEditor };
