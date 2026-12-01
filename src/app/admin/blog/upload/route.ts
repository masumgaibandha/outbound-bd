import { NextResponse } from "next/server";

import { authorizeAgencyAdminAction } from "@/lib/agency-admin/authorize";
import { NOT_AUTHORIZED_MESSAGE } from "@/lib/agency-admin/messages";
import { checkImageFile, isBlobStorageConfigured, uploadBlogImage } from "@/lib/blog/image-upload";

/**
 * POST multipart `file` -> `{ url }`. Used by the post editor's cover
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

  if (!isBlobStorageConfigured()) {
    return NextResponse.json(
      { error: "Image uploads aren't configured. Set BLOB_READ_WRITE_TOKEN." },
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
    console.error("[admin/blog/upload] Vercel Blob upload failed", error);
    return NextResponse.json({ error: "Upload failed. Try again." }, { status: 502 });
  }
}
