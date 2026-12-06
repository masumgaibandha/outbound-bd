import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * "Database down": the repository read rejects or never answers. No
 * mongodb-memory-server here; the repository is mocked.
 */

vi.mock("next/cache", () => ({ unstable_cache: (fn: () => Promise<unknown>) => fn }));

const readMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/site-content/repository", () => ({ readSiteContentData: readMock }));

import { FOUNDER_STATS_DEFAULT } from "@/lib/site-content/founder-stats";
import {
  SITE_CONTENT_BUILD_READ_TIMEOUT_MS,
  SITE_CONTENT_READ_TIMEOUT_MS,
  getSiteContent,
} from "@/lib/site-content/get-site-content";

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("MONGODB_URI", "mongodb://unreachable.invalid:27017/outbound-bd");
  readMock.mockReset();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("getSiteContent when the database is down", () => {
  it("falls back to the TS default when the read fails", async () => {
    readMock.mockRejectedValue(new Error("MongoServerSelectionError: connect ECONNREFUSED"));
    expect(await getSiteContent("founder-stats")).toEqual(FOUNDER_STATS_DEFAULT);
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining("showing the built-in default"), expect.any(Error));
  });

  it("falls back to the TS default when the read hangs past the timeout", async () => {
    vi.useFakeTimers();
    readMock.mockReturnValue(new Promise(() => {}));
    const result = getSiteContent("founder-stats");
    await vi.advanceTimersByTimeAsync(SITE_CONTENT_READ_TIMEOUT_MS);
    expect(await result).toEqual(FOUNDER_STATS_DEFAULT);
    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('Could not read "founder-stats"'),
      expect.objectContaining({ message: `Timed out after ${SITE_CONTENT_READ_TIMEOUT_MS}ms` }),
    );
  });

  it("waits longer during next build, where no visitor is waiting", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    const saved = { ...FOUNDER_STATS_DEFAULT, upworkJobs: "300" };
    readMock.mockReturnValue(
      new Promise((resolve) => setTimeout(() => resolve(saved), SITE_CONTENT_READ_TIMEOUT_MS + 1_000)),
    );
    const result = getSiteContent("founder-stats");
    await vi.advanceTimersByTimeAsync(SITE_CONTENT_READ_TIMEOUT_MS + 1_000);
    expect(await result).toEqual(saved);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("still gives up during next build after the build timeout", async () => {
    vi.useFakeTimers();
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    readMock.mockReturnValue(new Promise(() => {}));
    const result = getSiteContent("founder-stats");
    await vi.advanceTimersByTimeAsync(SITE_CONTENT_BUILD_READ_TIMEOUT_MS);
    expect(await result).toEqual(FOUNDER_STATS_DEFAULT);
  });

  it("returns the saved block when the read answers just before the timeout", async () => {
    vi.useFakeTimers();
    const saved = { ...FOUNDER_STATS_DEFAULT, upworkJobs: "300" };
    readMock.mockReturnValue(
      new Promise((resolve) => setTimeout(() => resolve(saved), SITE_CONTENT_READ_TIMEOUT_MS - 1)),
    );
    const result = getSiteContent("founder-stats");
    await vi.advanceTimersByTimeAsync(SITE_CONTENT_READ_TIMEOUT_MS - 1);
    expect(await result).toEqual(saved);
    expect(consoleError).not.toHaveBeenCalled();
  });
});
