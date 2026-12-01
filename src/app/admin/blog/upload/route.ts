import { NextResponse } from "next/server";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import { NOT_AUTHORIZED_MESSAGE } from "@/lib/agency-admin/messages";
import {
  BlogBlobNotConfiguredError,
  checkImageFile,
  getBlogBlobStoreId,
  uploadBlogImage,
} from "@/lib/blog/image-upload";

/**
 * POST multipart `file` -> `{ url }`, stored in the public blog Blob store
 * (see `src/lib/blog/image-upload.ts`). Used by the post editor's cover
 * upload and its "Add image" button. Lives under `/admin` (not `/api`), so
 * `src/proxy.ts` Basic Auth covers it, and it re-checks auth plus the
 * same-origin rule itself, like every mutating Server Action here.
 */
export async function POST(request: Request): Promise<Response> {
  const authorized = await authorizeAgencyAdminAction();
  if (!authorized.ok) {
    const status = authorized.message === NOT_AUTHORIZED_MESSAGE ? 401 : 403;
    return NextResponse.json({ error: authorized.message }, { status });
  }

  // Checked up front so a misconfigured deploy says so before reading the file.
  // The OIDC token is checked in `uploadBlogImage` (it needs the request context).
  if (!getBlogBlobStoreId()) {
    return NextResponse.json(
      { error: "Image uploads aren't configured. Set BLOG_BLOB_STORE_ID." },
      { status: 503 },
    );
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Send the image as multipart form data." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  }

  const checked = await checkImageFile(file);
  if (!checked.ok) return NextResponse.json({ error: checked.message }, { status: 400 });

  try {
    const url = await uploadBlogImage(file.name, checked.type, checked.bytes);
    return NextResponse.json({ url }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof BlogBlobNotConfiguredError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[admin/blog/upload] Vercel Blob upload failed", error);
    return NextResponse.json({ error: "Upload failed. Try again." }, { status: 502 });
  }
}
