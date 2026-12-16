// Must be the first import — the auth rate limiter stores hits in MongoDB.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import sharp from "sharp";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);

const putMock = vi.hoisted(() => vi.fn());
vi.mock("@vercel/blob", () => ({ put: putMock }));

const oidcTokenMock = vi.hoisted(() => vi.fn());
vi.mock("@vercel/oidc", () => ({ getVercelOidcToken: oidcTokenMock }));

const BLOG_STORE_ID = "store_blogPublic123";
// The PRIVATE payments store's token. Blog uploads must never use it.
const PAYMENTS_TOKEN = "vercel_blob_rw_paymentsPrivate_secret";

import { POST } from "@/app/admin/(panel)/blog/upload/route";
import { TARGET_IMAGE_BYTES } from "@/lib/blog/image-processing";
import { detectImageType } from "@/lib/blog/image-upload";
import { RATE_LIMIT_COLLECTION } from "@/lib/masterclass/rate-limit";
import { connectToDatabase } from "@/lib/mongoose";
import { mockAdminRequestHeaders } from "../helpers/agency-admin-request";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function uploadRequest(file: File | null): Request {
  const formData = new FormData();
  if (file) formData.set("file", file);
  return new Request("https://outbound-preview-abc123.vercel.app/admin/blog/upload", { method: "POST", body: formData });
}

beforeEach(async () => {
  const connection = await connectToDatabase();
  await connection.connection.db?.collection(RATE_LIMIT_COLLECTION).deleteMany({});
  vi.unstubAllEnvs();
  vi.stubEnv("BLOG_BLOB_STORE_ID", BLOG_STORE_ID);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", PAYMENTS_TOKEN);
  oidcTokenMock.mockResolvedValue("oidc-token-from-request");
  putMock.mockResolvedValue({ url: "https://store.public.blob.vercel-storage.com/blog/chart-abc.png" });
});

afterEach(() => {
  vi.unstubAllEnvs();
  headersMock.mockReset();
  putMock.mockReset();
  oidcTokenMock.mockReset();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("POST /admin/blog/upload", () => {
  it("uploads a PNG to the public blog store via OIDC under blog/ and returns its URL", async () => {
    mockAdminRequestHeaders(headersMock);
    const response = await POST(uploadRequest(new File([PNG_BYTES], "My Chart.png", { type: "image/png" })));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ url: "https://store.public.blob.vercel-storage.com/blog/chart-abc.png" });
    expect(putMock).toHaveBeenCalledWith(
      "blog/my-chart.png",
      expect.any(Buffer),
      expect.objectContaining({
        access: "public",
        storeId: BLOG_STORE_ID,
        oidcToken: "oidc-token-from-request",
        addRandomSuffix: true,
        contentType: "image/png",
      }),
    );
    const options = putMock.mock.calls[0][2];
    expect(options).not.toHaveProperty("token");
    expect(JSON.stringify(options)).not.toContain(PAYMENTS_TOKEN);
  });

  it("never falls back to the payments store's BLOB_READ_WRITE_TOKEN when no OIDC token is available", async () => {
    oidcTokenMock.mockRejectedValue(new Error("The 'x-vercel-oidc-token' header is missing from the request."));
    mockAdminRequestHeaders(headersMock);
    const response = await POST(uploadRequest(new File([PNG_BYTES], "a.png")));

    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("VERCEL_OIDC_TOKEN");
    expect(putMock).not.toHaveBeenCalled();
  });

  it("treats an empty OIDC token as missing", async () => {
    oidcTokenMock.mockResolvedValue("  ");
    mockAdminRequestHeaders(headersMock);
    const response = await POST(uploadRequest(new File([PNG_BYTES], "a.png")));
    expect(response.status).toBe(503);
    expect(putMock).not.toHaveBeenCalled();
  });

  it("rejects an unauthenticated request with 401", async () => {
    mockAdminRequestHeaders(headersMock, { signedIn: false });
    const response = await POST(uploadRequest(new File([PNG_BYTES], "a.png")));
    expect(response.status).toBe(401);
    expect(putMock).not.toHaveBeenCalled();
  });

  it("rejects a cross-origin request with 403", async () => {
    mockAdminRequestHeaders(headersMock, { origin: "https://evil.example.com" });
    const response = await POST(uploadRequest(new File([PNG_BYTES], "a.png")));
    expect(response.status).toBe(403);
    expect(putMock).not.toHaveBeenCalled();
  });

  it("returns 503 naming BLOG_BLOB_STORE_ID when the blog store isn't configured, even with the payments token set", async () => {
    vi.stubEnv("BLOG_BLOB_STORE_ID", "");
    mockAdminRequestHeaders(headersMock);
    const response = await POST(uploadRequest(new File([PNG_BYTES], "a.png")));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toContain("BLOG_BLOB_STORE_ID");
    expect(putMock).not.toHaveBeenCalled();
  });

  it("rejects an SVG or HTML file even when it claims to be a PNG", async () => {
    mockAdminRequestHeaders(headersMock);
    const svg = new File(['<svg onload="alert(1)"></svg>'], "evil.png", { type: "image/png" });
    const response = await POST(uploadRequest(svg));
    expect(response.status).toBe(400);
    expect(putMock).not.toHaveBeenCalled();
  });

  it("rejects a missing file and an oversized file", async () => {
    mockAdminRequestHeaders(headersMock);
    expect((await POST(uploadRequest(null))).status).toBe(400);
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(PNG_BYTES);
    expect((await POST(uploadRequest(new File([big], "big.png")))).status).toBe(400);
  });
});

/** A photo-like JPEG (gradients plus grain) that compresses about as badly as a real photo. */
async function photoJpeg(width: number, height: number): Promise<Uint8Array<ArrayBuffer>> {
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const grain = () => (Math.random() - 0.5) * 60;
      raw[i] = (x / width) * 255 + grain();
      raw[i + 1] = (y / height) * 255 + grain();
      raw[i + 2] = 128 + 60 * Math.sin(x / 40) * Math.cos(y / 30) + grain();
    }
  }
  return new Uint8Array(await sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 92 }).toBuffer());
}

function uploadWithPurpose(file: File, purpose: string): Request {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("purpose", purpose);
  return new Request("https://outbound-preview-abc123.vercel.app/admin/blog/upload", { method: "POST", body: formData });
}

/** The bytes and options the route sent to `put()`. */
async function stored() {
  const [pathname, body, options] = putMock.mock.calls[0] as [string, Buffer, Record<string, unknown>];
  return { pathname, body, options, meta: await sharp(body).metadata() };
}

describe("POST /admin/blog/upload compression", () => {
  it("resizes a cover to 1600px wide and stores it as a JPEG under 300 KB", async () => {
    mockAdminRequestHeaders(headersMock);
    const input = await photoJpeg(2400, 1600);
    expect(input.length).toBeGreaterThan(TARGET_IMAGE_BYTES);
    const response = await POST(uploadWithPurpose(new File([input], "Team Photo.jpg"), "cover"));

    expect(response.status).toBe(201);
    const { pathname, body, options, meta } = await stored();
    expect(pathname).toBe("blog/team-photo.jpg");
    expect(options).toMatchObject({ access: "public", storeId: BLOG_STORE_ID, oidcToken: "oidc-token-from-request", contentType: "image/jpeg" });
    expect(options).not.toHaveProperty("token");
    expect(meta).toMatchObject({ format: "jpeg", width: 1600, height: 1067 });
    expect(body.length).toBeLessThanOrEqual(TARGET_IMAGE_BYTES);
  });

  it("never enlarges a cover narrower than 1600px and turns transparency into the canvas colour", async () => {
    mockAdminRequestHeaders(headersMock);
    const png = await sharp({ create: { width: 800, height: 450, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .png()
      .toBuffer();
    const response = await POST(uploadWithPurpose(new File([new Uint8Array(png)], "logo.png"), "cover"));

    expect(response.status).toBe(201);
    const { pathname, body, meta } = await stored();
    expect(pathname).toBe("blog/logo.jpg");
    expect(meta).toMatchObject({ format: "jpeg", width: 800, height: 450 });
    const { data } = await sharp(body).raw().toBuffer({ resolveWithObject: true });
    expect([...data.subarray(0, 3)].every((channel) => channel > 240)).toBe(true);
  });

  it("crops an OG image to a 1200x630 JPEG under 300 KB", async () => {
    mockAdminRequestHeaders(headersMock);
    const response = await POST(uploadWithPurpose(new File([await photoJpeg(1000, 1400)], "share.jpg"), "og"));

    expect(response.status).toBe(201);
    const { body, options, meta } = await stored();
    expect(options).toMatchObject({ storeId: BLOG_STORE_ID, oidcToken: "oidc-token-from-request", contentType: "image/jpeg" });
    expect(meta).toMatchObject({ format: "jpeg", width: 1200, height: 630 });
    expect(body.length).toBeLessThanOrEqual(TARGET_IMAGE_BYTES);
  });

  it("stores an in-body image as uploaded", async () => {
    mockAdminRequestHeaders(headersMock);
    const input = await photoJpeg(2000, 1000);
    const response = await POST(uploadWithPurpose(new File([input], "chart.jpg"), "body"));

    expect(response.status).toBe(201);
    const { body } = await stored();
    expect(new Uint8Array(body)).toEqual(input);
  });

  it("rejects an unknown purpose and an image sharp can't decode", async () => {
    mockAdminRequestHeaders(headersMock);
    expect((await POST(uploadWithPurpose(new File([PNG_BYTES], "a.png"), "avatar"))).status).toBe(400);
    const broken = await POST(uploadWithPurpose(new File([PNG_BYTES], "a.png"), "cover"));
    expect(broken.status).toBe(400);
    expect((await broken.json()).error).toContain("Couldn't read this image");
    expect(putMock).not.toHaveBeenCalled();
  });
});

describe("detectImageType", () => {
  it("recognises the allowed formats from their first bytes", () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageType(PNG_BYTES)).toBe("image/png");
    expect(detectImageType(new TextEncoder().encode("GIF89a..."))).toBe("image/gif");
    expect(detectImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(detectImageType(new TextEncoder().encode("\0\0\0\x1cftypavif"))).toBe("image/avif");
    expect(detectImageType(new TextEncoder().encode("<html>"))).toBeNull();
  });
});
