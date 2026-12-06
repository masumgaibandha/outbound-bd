// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Outside a Next request there is no incremental cache, so `unstable_cache`
// would throw. Pass straight through and record the tags it was given.
type UnstableCache = (
  fn: () => Promise<unknown>,
  keyParts?: string[],
  options?: { tags?: string[] },
) => () => Promise<unknown>;
const unstableCacheMock = vi.hoisted(() => vi.fn<UnstableCache>((fn) => fn));
vi.mock("next/cache", () => ({ unstable_cache: unstableCacheMock }));

import { SiteContent } from "@/lib/models/site-content";
import { connectToDatabase } from "@/lib/mongoose";
import { FOUNDER_STATS_DEFAULT } from "@/lib/site-content/founder-stats";
import { getSiteContent } from "@/lib/site-content/get-site-content";

const KEY = "founder-stats" as const;

beforeAll(async () => {
  await connectToDatabase();
  await SiteContent.init();
});

beforeEach(async () => {
  await SiteContent.deleteMany({});
  unstableCacheMock.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("getSiteContent", () => {
  it("returns the TS default when nothing is saved", async () => {
    expect(await getSiteContent(KEY)).toEqual(FOUNDER_STATS_DEFAULT);
  });

  it("returns the saved block when it is valid", async () => {
    const saved = { ...FOUNDER_STATS_DEFAULT, upworkJobs: "300", upworkJobSuccess: "99%" };
    await SiteContent.create({ key: KEY, data: saved, version: 1 });
    expect(await getSiteContent(KEY)).toEqual(saved);
  });

  it("caches under the block's own tag", async () => {
    await getSiteContent(KEY);
    expect(unstableCacheMock).toHaveBeenCalledWith(expect.any(Function), ["site-content", KEY], {
      tags: ["site-content:founder-stats"],
    });
  });

  it("falls back to the TS default, and logs, when the saved block is invalid", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await SiteContent.create({ key: KEY, data: { ...FOUNDER_STATS_DEFAULT, upworkJobs: "lots" }, version: 1 });
    expect(await getSiteContent(KEY)).toEqual(FOUNDER_STATS_DEFAULT);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('Saved "founder-stats" is invalid'), expect.anything());
  });

  it("falls back to the TS default when the saved block has the wrong shape", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await SiteContent.create({ key: KEY, data: ["not", "an", "object"], version: 1 });
    expect(await getSiteContent(KEY)).toEqual(FOUNDER_STATS_DEFAULT);
  });

  it("returns the TS default without touching the database when MONGODB_URI is unset", async () => {
    await SiteContent.create({ key: KEY, data: { ...FOUNDER_STATS_DEFAULT, upworkJobs: "300" }, version: 1 });
    vi.stubEnv("MONGODB_URI", "");
    expect(await getSiteContent(KEY)).toEqual(FOUNDER_STATS_DEFAULT);
    expect(unstableCacheMock).not.toHaveBeenCalled();
  });

  it("falls back to the TS default when the cache layer itself fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    unstableCacheMock.mockImplementationOnce(() => () => Promise.reject(new Error("Invariant: incrementalCache missing")));
    expect(await getSiteContent(KEY)).toEqual(FOUNDER_STATS_DEFAULT);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('Could not read "founder-stats"'), expect.any(Error));
  });
});
