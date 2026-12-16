// @vitest-environment jsdom
// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../../helpers/mongodb-memory-server";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import mongoose from "mongoose";
import type { ComponentProps } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Every admin page checks the session first (requireAdminPage); that check has its own tests.
vi.mock("@/lib/agency-admin/page-guard", () => ({
  requireAdminPage: async () => ({ actor: "Masum", sessionId: "64b000000000000000000001" }),
}));

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));
// The admin's session check, faked: `signedIn` in mockAdminRequestHeaders() decides it.
vi.mock("@/lib/agency-admin/session", async (importOriginal) =>
  (await import("../../helpers/agency-admin-request")).withFakeAdminSession(importOriginal),
);
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

/** Wraps the real Server Action so a test can either spy on it or replace it. */
const saveMock = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/(panel)/blog/actions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/app/admin/(panel)/blog/actions")>()),
  savePostAction: saveMock,
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: ComponentProps<"img"> & { src: unknown }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} />
  ),
}));

import EditBlogPostPage from "@/app/admin/(panel)/blog/[id]/page";
import { PostEditor, type PostEditorValues } from "@/components/admin/blog/post-editor";
import { dhakaDateOnlyToUtcStart } from "@/lib/agency-admin/timezone";
import { BlogCategory } from "@/lib/models/blog-category";
import { BlogPost } from "@/lib/models/blog-post";
import { connectToDatabase } from "@/lib/mongoose";
import { mockAdminRequestHeaders } from "../../helpers/agency-admin-request";

const SAVED: PostEditorValues = {
  title: "How we book meetings",
  slug: "how-we-book-meetings",
  summary: "A short summary.",
  categorySlug: "lead-generation",
  status: "PUBLISHED",
  publishedOn: "2026-11-20",
  coverImageUrl: "",
  coverImageAlt: "",
  body: "## Intro\n\nHello.",
  metaTitle: "",
  ogImageUrl: "",
};

const CATEGORIES = [
  { name: "Cold Email", slug: "cold-email" },
  { name: "Lead Generation", slug: "lead-generation" },
];

/** The form data of the `n`th save (1-based). `savePostAction` is bound to the post id first. */
function sent(n: number): Record<string, string> {
  const formData = saveMock.mock.calls[n - 1]![2] as FormData;
  return Object.fromEntries([...formData.entries()].map(([key, value]) => [key, String(value)]));
}

beforeAll(async () => {
  await connectToDatabase();
  await BlogPost.init();
});

beforeEach(async () => {
  await Promise.all([BlogPost.deleteMany({}), BlogCategory.deleteMany({})]);
  await BlogCategory.insertMany(CATEGORIES);
});

afterEach(() => {
  saveMock.mockReset();
  headersMock.mockReset();
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("PostEditor", () => {
  it("opens an existing post with its saved status, category and publish date", () => {
    render(<PostEditor postId="0123456789abcdef01234567" initialValues={SAVED} categories={CATEGORIES} />);
    expect(screen.getByLabelText("Status")).toHaveValue("PUBLISHED");
    expect(screen.getByLabelText("Category")).toHaveValue("lead-generation");
    expect(screen.getByLabelText("Publish date")).toHaveValue("2026-11-20");
  });

  it("keeps status, category and publish date when a post is saved twice without changes", async () => {
    const user = userEvent.setup();
    saveMock.mockResolvedValue({ ok: true, message: "Post saved." });
    render(<PostEditor postId="0123456789abcdef01234567" initialValues={SAVED} categories={CATEGORIES} />);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Post saved.");

    // A successful save must not reset the selects to "Draft" / "Choose a category"...
    expect(screen.getByLabelText("Status")).toHaveValue("PUBLISHED");
    expect(screen.getByLabelText("Category")).toHaveValue("lead-generation");
    expect(screen.getByLabelText("Publish date")).toHaveValue("2026-11-20");

    // ...so a second save sends the saved values again.
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(2));

    for (const n of [1, 2]) {
      expect(sent(n)).toMatchObject({
        status: "PUBLISHED",
        categorySlug: "lead-generation",
        publishedOn: "2026-11-20",
        title: SAVED.title,
        slug: SAVED.slug,
      });
    }
  });
});

describe("Edit post page", () => {
  it("opening a published post and saving it without changes keeps status, category and publish date", async () => {
    const { savePostAction } = await vi.importActual<typeof import("@/app/admin/(panel)/blog/actions")>("@/app/admin/(panel)/blog/actions");
    saveMock.mockImplementation(savePostAction);
    mockAdminRequestHeaders(headersMock);
    const publishedAt = dhakaDateOnlyToUtcStart("2026-11-20");
    const post = await BlogPost.create({
      title: SAVED.title,
      slug: SAVED.slug,
      summary: SAVED.summary,
      categorySlug: "lead-generation",
      status: "PUBLISHED",
      publishedAt,
      body: SAVED.body,
    });

    const user = userEvent.setup();
    render(await EditBlogPostPage({ params: Promise.resolve({ id: post.id }), searchParams: Promise.resolve({}) }));
    expect(screen.getByLabelText("Status")).toHaveValue("PUBLISHED");
    expect(screen.getByLabelText("Category")).toHaveValue("lead-generation");
    expect(screen.getByLabelText("Publish date")).toHaveValue("2026-11-20");

    for (let save = 1; save <= 2; save++) {
      await user.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(saveMock).toHaveBeenCalledTimes(save));
      expect(await screen.findByRole("status")).toHaveTextContent("Post saved.");

      const stored = await BlogPost.findById(post.id).lean();
      expect(stored).toMatchObject({ status: "PUBLISHED", categorySlug: "lead-generation" });
      expect(stored!.publishedAt.toISOString()).toBe(publishedAt.toISOString());
    }
  });
});
