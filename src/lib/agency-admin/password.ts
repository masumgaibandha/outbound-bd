import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/**
 * The `/admin` sign-in password, stored only as a scrypt hash in the
 * `ADMIN_PASSWORD_HASH` env var (never in the database, never in plain
 * text). `npm run admin:hash-password` makes one with `hashPassword()`.
 *
 * Format: `scrypt:N:r:p:salt:hash`, salt and hash base64url. Colons, not
 * `$`: Next's env loader expands `$NAME` inside `.env` files, which would
 * silently corrupt a `$`-separated hash.
 *
 * Deliberately free of `server-only` and `@/` imports: the hash script runs
 * this file directly with Node (type stripping), outside Next.
 */

export const SCRYPT_DEFAULTS = { N: 131_072, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
/** Bounds for values read back from the env, so a mistyped hash can't make every sign-in take minutes. */
const MIN_N = 1_024;
const MAX_N = 1_048_576;
/** Longer input is rejected before hashing. */
export const MAX_PASSWORD_LENGTH = 256;
export const MIN_PASSWORD_LENGTH = 12;

export interface ScryptParams {
  N: number;
  r: number;
  p: number;
}

export interface ParsedPasswordHash extends ScryptParams {
  salt: Buffer;
  hash: Buffer;
}

const BASE64URL = /^[A-Za-z0-9_-]+$/;

function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

/** `null` for anything that is not a well-formed hash in the colon format. */
export function parsePasswordHash(stored: string): ParsedPasswordHash | null {
  const parts = stored.trim().split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [, nText, rText, pText, saltText, hashText] = parts;
  if (![nText, rText, pText].every((text) => /^\d{1,8}$/.test(text))) return null;
  const N = Number(nText);
  const r = Number(rText);
  const p = Number(pText);
  if (!isPowerOfTwo(N) || N < MIN_N || N > MAX_N) return null;
  if (r < 1 || r > 32 || p < 1 || p > 16) return null;
  if (!BASE64URL.test(saltText) || !BASE64URL.test(hashText)) return null;
  const salt = Buffer.from(saltText, "base64url");
  const hash = Buffer.from(hashText, "base64url");
  if (salt.length < SALT_LENGTH || hash.length < 32) return null;
  return { N, r, p, salt, hash };
}

function derive(password: string, salt: Buffer, keyLength: number, params: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      keyLength,
      { N: params.N, r: params.r, p: params.p, maxmem: 256 * params.N * params.r },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string, params: ScryptParams = SCRYPT_DEFAULTS): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await derive(password, salt, KEY_LENGTH, params);
  return ["scrypt", params.N, params.r, params.p, salt.toString("base64url"), hash.toString("base64url")].join(":");
}

/**
 * Constant-time comparison against a stored hash. Always runs scrypt for a
 * well-formed hash, whatever the input, so callers can run it for every
 * sign-in attempt and leak nothing through timing.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parsePasswordHash(stored);
  if (!parsed) return false;
  const tooLong = password.length > MAX_PASSWORD_LENGTH;
  const candidate = await derive(tooLong ? "" : password, parsed.salt, parsed.hash.length, parsed);
  return timingSafeEqual(candidate, parsed.hash) && !tooLong;
}

/**
 * A short, keyed fingerprint of the configured hash, stored on every
 * session. When the hash in the env changes (a new password), every
 * existing session stops matching and is signed out.
 */
export function passwordFingerprint(stored: string, secret: string): string {
  return createHmac("sha256", secret).update(`admin-password:${stored.trim()}`).digest("hex").slice(0, 32);
}
