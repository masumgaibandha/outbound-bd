import "server-only";

import { put } from "@vercel/blob";

import { slugify } from "@/lib/blog/slug";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/blog/validation";

/**
 * Blog image uploads (covers and in-body images) to Vercel Blob. Requires
 * `BLOB_READ_WRITE_TOKEN` (added automatically when a Blob store is
 * connected to the Vercel project; copy it into `.env.local` for local dev).
 */

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

const EXTENSIONS: Record<AllowedImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export function isBlobStorageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * The image type from the file's own first bytes, never from the browser's
 * claimed MIME type or the file name, so an HTML or SVG file renamed to
 * `.png` is rejected. `null` for anything that isn't one of the allowed
 * raster formats.
 */
export function detectImageType(bytes: Uint8Array): AllowedImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, ascii("GIF87a")) || startsWith(bytes, ascii("GIF89a"))) return "image/gif";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  if (startsWith(bytes, ascii("ftyp"), 4) && (startsWith(bytes, ascii("avif"), 8) || startsWith(bytes, ascii("avis"), 8))) {
    return "image/avif";
  }
  return null;
}

export type ImageCheckResult =
  | { ok: true; type: AllowedImageType; bytes: Uint8Array }
  | { ok: false; message: string };

export async function checkImageFile(file: File): Promise<ImageCheckResult> {
  if (file.size === 0) return { ok: false, message: "The file is empty." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, message: "Image is too large (4 MB max)." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return { ok: false, message: "Upload a JPEG, PNG, WebP, GIF or AVIF image." };
  return { ok: true, type, bytes };
}

/** Stores the image under `blog/` with a random suffix (never overwrites) and returns its public URL. */
export async function uploadBlogImage(fileName: string, type: AllowedImageType, bytes: Uint8Array): Promise<string> {
  const baseName = slugify(fileName.replace(/\.[^.]*$/, "")) || "image";
  const blob = await put(`blog/${baseName}.${EXTENSIONS[type]}`, Buffer.from(bytes), {
    access: "public",
    addRandomSuffix: true,
    contentType: type,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return blob.url;
}
