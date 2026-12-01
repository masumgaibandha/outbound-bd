import "server-only";

import { Schema, model, models } from "mongoose";

/** A blog category staff can add from the post editor. Posts reference it by `slug`. */
export interface BlogCategoryDocument {
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}

const blogCategorySchema = new Schema<BlogCategoryDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
  },
  { timestamps: true },
);

blogCategorySchema.index({ slug: 1 }, { unique: true, name: "uniq_slug" });

export const BlogCategory =
  models.BlogCategory ?? model<BlogCategoryDocument>("BlogCategory", blogCategorySchema);
