import "server-only";

import { Schema, model, models, type Model } from "mongoose";

/**
 * Browsers that have signed in to `/admin` before, by keyed user-agent hash.
 * A sign-in from a key not listed here sends the "new sign-in" alert email.
 * Kept apart from sessions so signing out doesn't make the next sign-in look
 * new; a device unused for 180 days is forgotten.
 */
export interface AdminKnownDeviceDocument {
  deviceKey: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

const adminKnownDeviceSchema = new Schema<AdminKnownDeviceDocument>(
  {
    deviceKey: { type: String, required: true },
    firstSeenAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

adminKnownDeviceSchema.index({ deviceKey: 1 }, { unique: true });
adminKnownDeviceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminKnownDevice =
  (models.AdminKnownDevice as Model<AdminKnownDeviceDocument> | undefined) ??
  model<AdminKnownDeviceDocument>("AdminKnownDevice", adminKnownDeviceSchema, "adminknowndevices");
