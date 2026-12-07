import "server-only";

import { Resolver } from "node:dns/promises";

/**
 * DNS lookups for the deliverability checker, with a per-lookup timeout and
 * a total budget for the whole check. DNS only: nothing here ever makes an
 * HTTP request to the domain being checked.
 */

export const PER_LOOKUP_TIMEOUT_MS = 2_000;
export const TOTAL_BUDGET_MS = 8_000;

export interface DnsClient {
  resolveMx(name: string): Promise<{ exchange: string; priority: number }[]>;
  resolveTxt(name: string): Promise<string[][]>;
  resolve4(name: string): Promise<string[]>;
  /** Abandons whatever is still in flight once the check is done. */
  cancel?(): void;
}

export type LookupOutcome<T> =
  | { kind: "ok"; value: T }
  /** The name exists but has no records of this type. */
  | { kind: "none" }
  /** The name doesn't exist at all. */
  | { kind: "nxdomain" }
  | { kind: "timeout" }
  | { kind: "error" };

export type Lookup = <T>(query: () => Promise<T>) => Promise<LookupOutcome<T>>;

/** Node's resolver, giving up after one try of `perLookupMs`. */
export function createSystemDnsClient(perLookupMs = PER_LOOKUP_TIMEOUT_MS): DnsClient {
  const resolver = new Resolver({ timeout: perLookupMs, tries: 1 });
  return {
    resolveMx: (name) => resolver.resolveMx(name),
    resolveTxt: (name) => resolver.resolveTxt(name),
    resolve4: (name) => resolver.resolve4(name),
    cancel: () => resolver.cancel(),
  };
}

const TIMEOUT = Symbol("timeout");

/**
 * Wraps each query with the smaller of `perLookupMs` and what is left of
 * `totalMs` (counted from this call). Once the budget is spent, every
 * further lookup reports "timeout" without being sent.
 */
export function createBudgetedLookup({
  perLookupMs = PER_LOOKUP_TIMEOUT_MS,
  totalMs = TOTAL_BUDGET_MS,
}: { perLookupMs?: number; totalMs?: number } = {}): Lookup {
  const deadline = Date.now() + totalMs;
  return async function lookup<T>(query: () => Promise<T>): Promise<LookupOutcome<T>> {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return { kind: "timeout" };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<typeof TIMEOUT>((resolve) => {
      timer = setTimeout(() => resolve(TIMEOUT), Math.min(perLookupMs, remaining));
    });
    try {
      const value = await Promise.race([query(), timeout]);
      if (value === TIMEOUT) return { kind: "timeout" };
      return { kind: "ok", value: value as T };
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      if (code === "ENODATA") return { kind: "none" };
      if (code === "ENOTFOUND") return { kind: "nxdomain" };
      if (code === "ETIMEOUT" || code === "ECANCELLED") return { kind: "timeout" };
      return { kind: "error" };
    } finally {
      clearTimeout(timer);
    }
  };
}
