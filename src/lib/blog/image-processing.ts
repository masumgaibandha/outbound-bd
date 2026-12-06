import "server-only";

import sharp, { type OutputInfo } from "sharp";

/**
 * Resizes and compresses cover and OG uploads before they are stored, so a
 * 4 MB phone photo or screenshot doesn't become a 4 MB cover on every blog
 * card. In-body images are stored as uploaded.
 *
 * - `cover`: at most 1600px wide (never enlarged), JPEG.
 * - `og`: exactly 1200x630 (cropped from the centre), JPEG — the size
 *   Facebook, LinkedIn and X expect for a large share card.
 *
 * Both aim for {@link TARGET_IMAGE_BYTES}: the JPEG quality steps down until
 * the file fits. If even the lowest step is over, the smallest result is
 * used, since a slightly bigger image beats a failed upload.
 */

export const IMAGE_PURPOSES = ["cover", "og", "body"] as const;
export type ImagePurpose = (typeof IMAGE_PURPOSES)[number];

export const COVER_MAX_WIDTH = 1600;
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const TARGET_IMAGE_BYTES = 300 * 1024;

const JPEG_QUALITIES = [82, 76, 70, 64, 58, 52, 46, 40];

/** Transparent areas (PNG, WebP, GIF) become the site's canvas colour, not black. */
const CANVAS_BACKGROUND = "#fdfbf6";

/** Thrown when sharp can't decode the upload. `message` is safe to show to staff. */
export class ImageProcessingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageProcessingError";
  }
}

export interface ProcessedImage {
  bytes: Uint8Array;
  type: "image/jpeg";
  width: number;
  height: number;
}

function pipeline(input: Uint8Array, purpose: Exclude<ImagePurpose, "body">) {
  // `rotate()` applies the EXIF orientation, so phone photos aren't sideways.
  const image = sharp(input, { failOn: "error" }).rotate().flatten({ background: CANVAS_BACKGROUND });
  return purpose === "og"
    ? image.resize(OG_WIDTH, OG_HEIGHT, { fit: "cover", position: "centre" })
    : image.resize({ width: COVER_MAX_WIDTH, withoutEnlargement: true });
}

export async function processBlogImage(
  input: Uint8Array,
  purpose: Exclude<ImagePurpose, "body">,
): Promise<ProcessedImage> {
  let smallest: { data: Buffer; info: OutputInfo } | null = null;
  try {
    for (const quality of JPEG_QUALITIES) {
      const result = await pipeline(input, purpose)
        .jpeg({ quality, mozjpeg: true, progressive: true })
        .toBuffer({ resolveWithObject: true });
      if (!smallest || result.data.length < smallest.data.length) smallest = result;
      if (result.data.length <= TARGET_IMAGE_BYTES) break;
    }
  } catch {
    throw new ImageProcessingError("Couldn't read this image. Try saving it again as JPEG or PNG.");
  }
  const { data, info } = smallest!;
  return { bytes: new Uint8Array(data), type: "image/jpeg", width: info.width, height: info.height };
}
