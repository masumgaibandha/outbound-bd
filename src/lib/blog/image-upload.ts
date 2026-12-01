import "server-only";

import { put } from "@vercel/blob";
import { getVercelOidcToken } from "@vercel/oidc";

import { slugify } from "@/lib/blog/slug";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/blog/validation";

/**
 * Blog image uploads (covers and in-body images) go to their own PUBLIC
 * Vercel Blob store, connected to the project with the env prefix
 * `BLOG_BLOB`. Auth is Vercel OIDC scoped to that store's id
 * (`BLOG_BLOB_STORE_ID`); there is no read-write token for it.
 *
 * NEVER let this fall back to `BLOB_READ_WRITE_TOKEN`: that token belongs
 * to the separate PRIVATE payments store (masterclass payment proofs).
 * `put()` silently falls back to it whenever it can't find an OIDC token
 * (see `resolveBlobAuth` in @vercel/blob), so this module resolves the
 * OIDC token itself, refuses to upload without one, and always passes
 * both `oidcToken` and `storeId` explicitly. With both given, the SDK
 * never reads `BLOB_READ_WRITE_TOKEN`.
 *
 * On Vercel the OIDC token comes from the request (`x-vercel-oidc-token`).
 * Locally it is `VERCEL_OIDC_TOKEN` from `vercel env pull`, refreshed with
 * the Vercel CLI login when it expires.
 */

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

/** Thrown before any upload is attempted when the blog store can't be reached safely. `message` is safe to show to staff. */
export class BlogBlobNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlogBlobNotConfiguredError";
  }
}

export function getBlogBlobStoreId(): string | null {
  const storeId = process.env.BLOG_BLOB_STORE_ID?.trim();
  return storeId ? storeId : null;
}

async function requireBlogBlobAuth(): Promise<{ storeId: string; oidcToken: string }> {
  const storeId = getBlogBlobStoreId();
  if (!storeId) {
    throw new BlogBlobNotConfiguredError("Image uploads aren't configured. Set BLOG_BLOB_STORE_ID.");
  }
  let oidcToken = "";
  try {
    oidcToken = (await getVercelOidcToken()).trim();
  } catch {
    oidcToken = "";
  }
  if (!oidcToken) {
    throw new BlogBlobNotConfiguredError(
      "Image uploads need a Vercel OIDC token. Locally, run `vercel env pull` to get VERCEL_OIDC_TOKEN.",
    );
  }
  return { storeId, oidcToken };
}

const EXTENSIONS: Record<AllowedImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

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

/**
 * Stores the image in the public blog store under `blog/` with a random
 * suffix (never overwrites) and returns its public URL. Throws
 * `BlogBlobNotConfiguredError` before uploading anything if the store id or
 * OIDC token is missing.
 */
export async function uploadBlogImage(fileName: string, type: AllowedImageType, bytes: Uint8Array): Promise<string> {
  const { storeId, oidcToken } = await requireBlogBlobAuth();
  const baseName = slugify(fileName.replace(/\.[^.]*$/, "")) || "image";
  const blob = await put(`blog/${baseName}.${EXTENSIONS[type]}`, Buffer.from(bytes), {
    access: "public",
    storeId,
    oidcToken,
    addRandomSuffix: true,
    contentType: type,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return blob.url;
}
