import "server-only";

import { Schema, model, models, type Model } from "mongoose";

/**
 * Failed `/admin` sign-in attempts and the account-wide lock. One failure
 * writes two records: `scope: "ip"` (keyed hash of the caller's IP) and
 * `scope: "account"` (the one admin account). TTL indexes clear both; see
 * `src/lib/agency-admin/login-throttle.ts` for the limits.
 */
export interface AdminLoginFailureDocument {
  scope: "ip" | "account";
  subjectHash: string;
  createdAt: Date;
  expiresAt: Date;
}

const adminLoginFailureSchema = new Schema<AdminLoginFailureDocument>(
  {
    scope: { type: String, required: true, enum: ["ip", "account"] },
    subjectHash: { type: String, required: true },
    createdAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

adminLoginFailureSchema.index({ scope: 1, subjectHash: 1, createdAt: -1 });
adminLoginFailureSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminLoginFailure =
  (models.AdminLoginFailure as Model<AdminLoginFailureDocument> | undefined) ??
  model<AdminLoginFailureDocument>("AdminLoginFailure", adminLoginFailureSchema, "adminloginfailures");

/** At most one document, `_id: "account"`. Kept a while after it ends, so failures from before the lock don't count twice. */
export interface AdminLoginLockDocument {
  _id: string;
  lockedAt: Date;
  lockedUntil: Date;
  expiresAt: Date;
}

const adminLoginLockSchema = new Schema<AdminLoginLockDocument>(
  {
    _id: { type: String, required: true },
    lockedAt: { type: Date, required: true },
    lockedUntil: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

adminLoginLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminLoginLock =
  (models.AdminLoginLock as Model<AdminLoginLockDocument> | undefined) ??
  model<AdminLoginLockDocument>("AdminLoginLock", adminLoginLockSchema, "adminloginlocks");
