"use client";

import Image from "next/image";
import {
  startTransition,
  useActionState,
  useDeferredValue,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";

import { createCategoryAction, savePostAction } from "@/app/admin/blog/actions";
import { DeletePostButton } from "@/components/admin/blog/delete-post-button";
import { renderMarkdown } from "@/lib/blog/markdown";
import type { BlogCategoryRecord } from "@/lib/blog/posts-repository";
import { slugify } from "@/lib/blog/slug";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_ALT_LENGTH,
  MAX_CATEGORY_NAME_LENGTH,
  MAX_META_TITLE_LENGTH,
  MAX_SUMMARY_LENGTH,
  MAX_TITLE_LENGTH,
} from "@/lib/blog/validation";

export interface PostEditorValues {
  title: string;
  slug: string;
  summary: string;
  categorySlug: string;
  status: "DRAFT" | "PUBLISHED";
  publishedOn: string;
  coverImageUrl: string;
  coverImageAlt: string;
  body: string;
  metaTitle: string;
  ogImageUrl: string;
}

interface PostEditorProps {
  /** `null` for a new, unsaved post. */
  postId: string | null;
  initialValues: PostEditorValues;
  categories: BlogCategoryRecord[];
  /** Shown once after a new post is created (the create redirects here). */
  notice?: string;
}

const initialState = { ok: true, message: "" };

const inputClass = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm";

/**
 * Uploads one image through `/admin/blog/upload` and returns its public URL.
 * The server resizes and compresses covers and OG images (`purpose`).
 */
async function uploadImage(file: File, purpose: "cover" | "body" | "og"): Promise<string> {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("purpose", purpose);
  const response = await fetch("/admin/blog/upload", { method: "POST", body: formData });
  const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!response.ok || !data.url) throw new Error(data.error ?? "Upload failed.");
  return data.url;
}

function altFromFileName(name: string): string {
  return name.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " ").trim();
}

export function PostEditor({ postId, initialValues, categories: initialCategories, notice }: PostEditorProps) {
  const [state, formAction, isSaving] = useActionState(savePostAction.bind(null, postId), initialState);

  const [title, setTitle] = useState(initialValues.title);
  const [slug, setSlug] = useState(initialValues.slug);
  // A saved post keeps its slug (its public URL) unless it's edited by hand.
  const [slugTouched, setSlugTouched] = useState(postId !== null);
  const [summary, setSummary] = useState(initialValues.summary);
  const [categories, setCategories] = useState(initialCategories);
  const [categorySlug, setCategorySlug] = useState(initialValues.categorySlug);
  const [coverImageUrl, setCoverImageUrl] = useState(initialValues.coverImageUrl);
  const [body, setBody] = useState(initialValues.body);
  const [metaTitle, setMetaTitle] = useState(initialValues.metaTitle);
  const [ogImageUrl, setOgImageUrl] = useState(initialValues.ogImageUrl);
  // Every field is controlled, and the form saves through `onSubmit`, not
  // `<form action>`: after a successful `action`, React calls the native
  // `form.reset()`, which puts each controlled `<select>` back on its first
  // option ("Draft", "Choose a category") while React state keeps the saved
  // value. The next save then sent those, so a published post went to draft.
  const [status, setStatus] = useState(initialValues.status);
  const [publishedOn, setPublishedOn] = useState(initialValues.publishedOn);
  const [coverImageAlt, setCoverImageAlt] = useState(initialValues.coverImageAlt);

  const [uploadMessage, setUploadMessage] = useState("");
  const [uploading, setUploading] = useState<"cover" | "body" | "og" | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [categoryMessage, setCategoryMessage] = useState("");
  const [isAddingCategory, startAddCategory] = useTransition();

  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const bodyImageInputRef = useRef<HTMLInputElement>(null);

  const deferredBody = useDeferredValue(body);
  const previewHtml = renderMarkdown(deferredBody);

  async function handleUpload(target: "cover" | "body" | "og", file: File | undefined) {
    if (!file) return;
    setUploading(target);
    setUploadMessage("");
    try {
      const url = await uploadImage(file, target);
      if (target === "cover") setCoverImageUrl(url);
      if (target === "og") setOgImageUrl(url);
      if (target === "body") insertIntoBody(`![${altFromFileName(file.name)}](${url})`);
    } catch (error) {
      setUploadMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(null);
    }
  }

  /** Inserts on its own line at the cursor (or the end), then puts the cursor after it. */
  function insertIntoBody(snippet: string) {
    const textarea = bodyRef.current;
    const start = textarea?.selectionStart ?? body.length;
    const end = textarea?.selectionEnd ?? body.length;
    const before = body.slice(0, start);
    const after = body.slice(end);
    const prefix = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const suffix = after.startsWith("\n") ? "\n" : "\n\n";
    const next = `${before}${prefix}${snippet}${suffix}${after}`;
    setBody(next);
    const cursor = before.length + prefix.length + snippet.length;
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(cursor, cursor);
    });
  }

  function addCategory() {
    const formData = new FormData();
    formData.set("name", newCategory);
    startAddCategory(async () => {
      const result = await createCategoryAction(initialState, formData);
      setCategoryMessage(result.message);
      if (result.ok && result.category) {
        const added = result.category;
        setCategories((current) =>
          current.some((category) => category.slug === added.slug)
            ? current
            : [...current, added].sort((a, b) => a.name.localeCompare(b.name)),
        );
        setCategorySlug(added.slug);
        setNewCategory("");
      }
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  const message = state.message || notice;
  const messageOk = state.message ? state.ok : true;

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-b border-gray-200 bg-gray-50/95 px-4 py-3 backdrop-blur">
        <button
          type="submit"
          form="post-form"
          disabled={isSaving}
          className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save"}
        </button>
        {postId ? (
          <a
            href={`/admin/blog/${postId}/preview`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100"
          >
            Preview
          </a>
        ) : (
          <span className="rounded-md border border-gray-200 px-3 py-1.5 text-sm text-gray-400" title="Save the post first">
            Preview
          </span>
        )}
        {postId ? <DeletePostButton postId={postId} /> : null}
        {message ? (
          <span role="status" className={`text-sm ${messageOk ? "text-green-700" : "text-red-700"}`}>
            {message}
          </span>
        ) : null}
        {postId ? <span className="ml-auto text-xs text-gray-500">Preview shows the last saved version.</span> : null}
      </div>

      <form id="post-form" onSubmit={submit} className="mt-6 space-y-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Title" htmlFor="title">
            <input
              id="title"
              name="title"
              required
              maxLength={MAX_TITLE_LENGTH}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (!slugTouched) setSlug(slugify(event.target.value));
              }}
              className={inputClass}
            />
          </Field>
          <Field label="Slug" htmlFor="slug" hint={`outboundbd.com/blog/${slug || "..."}`}>
            <input
              id="slug"
              name="slug"
              required
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value.toLowerCase());
              }}
              onBlur={() => setSlug(slugify(slug))}
              className={inputClass}
            />
          </Field>
          <Field
            label="Summary"
            htmlFor="summary"
            hint={`${summary.length}/${MAX_SUMMARY_LENGTH} · shown on cards and used as the meta description`}
            className="lg:col-span-2"
          >
            <textarea
              id="summary"
              name="summary"
              required
              rows={2}
              maxLength={MAX_SUMMARY_LENGTH}
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Category" htmlFor="categorySlug">
            <select
              id="categorySlug"
              name="categorySlug"
              required
              value={categorySlug}
              onChange={(event) => setCategorySlug(event.target.value)}
              className={inputClass}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name}
                </option>
              ))}
            </select>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                aria-label="New category name"
                placeholder="New category"
                maxLength={MAX_CATEGORY_NAME_LENGTH}
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    if (newCategory.trim()) addCategory();
                  }
                }}
                className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
              />
              <button
                type="button"
                onClick={addCategory}
                disabled={isAddingCategory || !newCategory.trim()}
                className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-60"
              >
                {isAddingCategory ? "Adding..." : "Add category"}
              </button>
              {categoryMessage ? <span className="text-xs text-gray-600">{categoryMessage}</span> : null}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Status" htmlFor="status">
              <select
                id="status"
                name="status"
                value={status}
                onChange={(event) => setStatus(event.target.value as PostEditorValues["status"])}
                className={inputClass}
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </Field>
            <Field label="Publish date" htmlFor="publishedOn" hint="A future date keeps it hidden until then.">
              <input
                id="publishedOn"
                name="publishedOn"
                type="date"
                required
                value={publishedOn}
                onChange={(event) => setPublishedOn(event.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        </div>

        <fieldset className="rounded-lg border border-gray-200 bg-white p-4">
          <legend className="px-1 text-sm font-semibold">Cover image</legend>
          <input type="hidden" name="coverImageUrl" value={coverImageUrl} />
          <div className="flex flex-wrap items-start gap-4">
            {coverImageUrl ? (
              <Image
                src={coverImageUrl}
                alt=""
                width={240}
                height={135}
                unoptimized
                className="h-[135px] w-[240px] rounded-md border border-gray-200 object-cover"
              />
            ) : (
              <div className="flex h-[135px] w-[240px] items-center justify-center rounded-md border border-dashed border-gray-300 text-xs text-gray-500">
                No cover
              </div>
            )}
            <div className="flex min-w-[240px] flex-1 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <UploadButton
                  label={coverImageUrl ? "Replace cover" : "Upload cover"}
                  busy={uploading === "cover"}
                  onFile={(file) => handleUpload("cover", file)}
                />
                {coverImageUrl ? (
                  <button
                    type="button"
                    onClick={() => setCoverImageUrl("")}
                    className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <Field label="Cover alt text" htmlFor="coverImageAlt" hint="Describe the image for screen readers.">
                <input
                  id="coverImageAlt"
                  name="coverImageAlt"
                  maxLength={MAX_ALT_LENGTH}
                  value={coverImageAlt}
                  onChange={(event) => setCoverImageAlt(event.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </fieldset>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="body" className="text-sm font-semibold">
              Body (Markdown)
            </label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Use ## for section headings.</span>
              <button
                type="button"
                onClick={() => bodyImageInputRef.current?.click()}
                disabled={uploading === "body"}
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-60"
              >
                {uploading === "body" ? "Uploading..." : "Add image"}
              </button>
              <input
                ref={bodyImageInputRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(",")}
                className="hidden"
                onChange={(event) => {
                  void handleUpload("body", event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </div>
          </div>
          {uploadMessage ? <p className="mt-2 text-sm text-red-700">{uploadMessage}</p> : null}
          <div className="mt-2 grid gap-4 lg:grid-cols-2">
            <textarea
              ref={bodyRef}
              id="body"
              name="body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              spellCheck
              className="min-h-[560px] w-full rounded-md border border-gray-300 bg-white p-3 font-mono text-sm leading-relaxed"
            />
            <div className="min-h-[560px] overflow-auto rounded-md border border-gray-200 bg-canvas p-5" aria-label="Live preview">
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-gray-500">Live preview</p>
              {body.trim() ? (
                <div className="blog-prose" dangerouslySetInnerHTML={{ __html: previewHtml }} />
              ) : (
                <p className="text-sm text-gray-500">Start writing to see the preview.</p>
              )}
            </div>
          </div>
        </div>

        <fieldset className="rounded-lg border border-gray-200 bg-white p-4">
          <legend className="px-1 text-sm font-semibold">SEO (optional)</legend>
          <div className="grid gap-4 lg:grid-cols-2">
            <Field
              label="Meta title"
              htmlFor="metaTitle"
              hint={`${metaTitle.length}/${MAX_META_TITLE_LENGTH} · defaults to the post title`}
            >
              <input
                id="metaTitle"
                name="metaTitle"
                maxLength={MAX_META_TITLE_LENGTH}
                value={metaTitle}
                onChange={(event) => setMetaTitle(event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="OG image URL" htmlFor="ogImageUrl" hint="Defaults to the cover image. Uploads are cropped to 1200x630.">
              <div className="flex gap-2">
                <input
                  id="ogImageUrl"
                  name="ogImageUrl"
                  type="url"
                  value={ogImageUrl}
                  onChange={(event) => setOgImageUrl(event.target.value)}
                  placeholder={coverImageUrl || "https://..."}
                  className={inputClass}
                />
                <UploadButton label="Upload" busy={uploading === "og"} onFile={(file) => handleUpload("og", file)} />
              </div>
            </Field>
          </div>
        </fieldset>
      </form>
    </div>
  );
}

function UploadButton({ label, busy, onFile }: { label: string; busy: boolean; onFile: (file: File | undefined) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="shrink-0 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-60"
      >
        {busy ? "Uploading..." : label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1 ${className ?? ""}`}>
      <label htmlFor={htmlFor} className="text-xs font-medium text-gray-600">
        {label}
      </label>
      {children}
      {hint ? <span className="text-xs text-gray-500">{hint}</span> : null}
    </div>
  );
}
