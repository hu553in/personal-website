import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { GET as getProfileImage } from "../og.png/route";
import { GET as getRegistryImage } from "../registry/og.png/route";

const imageWidth = 1200;
const imageHeight = 630;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

describe.each([
  [
    "profile",
    getProfileImage,
    "ed9b2094aabfebb1fc0f3ea773cf308ac3ac4d9bb15a5e7a5a52b46a28872fd6",
  ],
  [
    "registry",
    getRegistryImage,
    "b969cb47dd83a899e3e0e62b089d69dc56f5246e8cbaae1b54fcc38240fe611e",
  ],
])("%s Open Graph image", (_name, getImage, expectedHash) => {
  it("renders the public PNG contract", async () => {
    const response = getImage();
    const image = new Uint8Array(await response.arrayBuffer());
    const dimensions = new DataView(image.buffer);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect([...image.subarray(0, pngSignature.length)]).toStrictEqual(
      pngSignature
    );
    expect(dimensions.getUint32(16)).toBe(imageWidth);
    expect(dimensions.getUint32(20)).toBe(imageHeight);
    expect(createHash("sha256").update(image).digest("hex")).toBe(expectedHash);
  });
});
