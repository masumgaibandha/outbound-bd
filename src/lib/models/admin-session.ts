import "server-only";

import { Schema, model, models, type Model } from "mongoose";

/**
 * One signed-in `/admin` browser. Holds only the SHA-256 of the session id
 * (the id itself lives only in the HttpOnly cookie), so a database read
 * alone can't be turned into a working cookie. MongoDB's TTL index removes
 * a record at its absolute expiry; idle expiry, sign-out and a changed
 * password (`passwordFingerprint`) are checked on every request by
 * `src/lib/agency-admin/session.ts`.
 */
export interface AdminSessionDocument {
  tokenHash: string;
  /** "Keep me signed in": a 30-day cookie instead of one that ends with the browser. */
  persistent: boolean;
  passwordFingerprint: string;
  /** Keyed hash of the user agent, for "new device" alerts. */
  deviceKey: string;
  /** Shown on the Account page, truncated. */
  userAgent: string;
  /** Two-letter country from Vercel's geo header, when present. */
  country?: string;
  createdAt: Date;
  lastSeenAt: Date;
  idleExpiresAt: Date;
  expiresAt: Date;
}

const adminSessionSchema = new Schema<AdminSessionDocument>(
  {
    tokenHash: { type: String, required: true },
    persistent: { type: Boolean, required: true },
    passwordFingerprint: { type: String, required: true },
    deviceKey: { type: String, required: true },
    userAgent: { type: String, default: "" },
    country: { type: String },
    createdAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    idleExpiresAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

adminSessionSchema.index({ tokenHash: 1 }, { unique: true });
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminSession =
  (models.AdminSession as Model<AdminSessionDocument> | undefined) ??
  model<AdminSessionDocument>("AdminSession", adminSessionSchema, "adminsessions");
