import "server-only";

import { Schema, model, models } from "mongoose";

/**
 * One editable block of public site content (e.g. `founder-stats`), saved
 * from `/admin/content`. At most one document per `key`. `data` holds the
 * whole block, replacing the TS default in full (never merged with it), and
 * is validated against the block's Zod schema on every write and every read
 * (see `src/lib/site-content/registry.ts`). No document for a key means the
 * site shows the TS default.
 *
 * `version` starts at 1 and goes up by one on every save. A save or reset
 * must name the version it was based on, so a stale browser tab can never
 * silently overwrite a newer save.
 */
export interface SiteContentDocument {
  key: string;
  data: unknown;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const siteContentSchema = new Schema<SiteContentDocument>(
  {
    key: { type: String, required: true, trim: true },
    data: { type: Schema.Types.Mixed, required: true },
    version: { type: Number, required: true, min: 1 },
  },
  { timestamps: true, minimize: false },
);

siteContentSchema.index({ key: 1 }, { unique: true, name: "uniq_key" });

export const SiteContent =
  models.SiteContent ?? model<SiteContentDocument>("SiteContent", siteContentSchema);
