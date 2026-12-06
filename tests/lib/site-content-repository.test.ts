// Must be the first import — points MONGODB_URI at an isolated in-memory instance.
import { mongod } from "../helpers/mongodb-memory-server";

import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { SiteContent } from "@/lib/models/site-content";
import { connectToDatabase } from "@/lib/mongoose";
import { FOUNDER_STATS_DEFAULT } from "@/lib/site-content/founder-stats";
import {
  getSiteContentRecord,
  readSiteContentData,
  resetSiteContent,
  saveSiteContent,
} from "@/lib/site-content/repository";

const KEY = "founder-stats" as const;
const edited = { ...FOUNDER_STATS_DEFAULT, upworkJobs: "300" };

beforeAll(async () => {
  await connectToDatabase();
  await SiteContent.init();
});

beforeEach(async () => {
  await SiteContent.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

describe("site content repository", () => {
  it("reads nothing before the first save", async () => {
    expect(await readSiteContentData(KEY)).toBeNull();
    expect(await getSiteContentRecord(KEY)).toBeNull();
  });

  it("creates version 1 from version 0, then bumps the version on each save", async () => {
    expect(await saveSiteContent(KEY, edited, 0)).toEqual({ ok: true, version: 1 });
    expect(await readSiteContentData(KEY)).toEqual(edited);

    const again = { ...edited, upworkHours: "23,000+" };
    expect(await saveSiteContent(KEY, again, 1)).toEqual({ ok: true, version: 2 });
    const record = await getSiteContentRecord(KEY);
    expect(record?.version).toBe(2);
    expect(record?.data).toEqual(again);
    expect(record?.updatedAt).toBeInstanceOf(Date);
    expect(await SiteContent.countDocuments({ key: KEY })).toBe(1);
  });

  it("rejects a save based on a stale version and keeps the newer data", async () => {
    await saveSiteContent(KEY, edited, 0);
    await saveSiteContent(KEY, { ...edited, upworkJobs: "301" }, 1);

    expect(await saveSiteContent(KEY, { ...edited, upworkJobs: "999" }, 1)).toEqual({ ok: false, reason: "conflict" });
    expect(await saveSiteContent(KEY, { ...edited, upworkJobs: "999" }, 0)).toEqual({ ok: false, reason: "conflict" });
    expect((await readSiteContentData(KEY)) as { upworkJobs: string }).toMatchObject({ upworkJobs: "301" });
  });

  it("rejects a save of a block that was reset in the meantime", async () => {
    await saveSiteContent(KEY, edited, 0);
    await resetSiteContent(KEY, 1);
    expect(await saveSiteContent(KEY, edited, 1)).toEqual({ ok: false, reason: "conflict" });
    expect(await readSiteContentData(KEY)).toBeNull();
  });

  it("reset deletes the saved block only at the current version", async () => {
    await saveSiteContent(KEY, edited, 0);
    expect(await resetSiteContent(KEY, 2)).toEqual({ ok: false, reason: "conflict" });
    expect(await readSiteContentData(KEY)).toEqual(edited);

    expect(await resetSiteContent(KEY, 1)).toEqual({ ok: true, version: 0 });
    expect(await readSiteContentData(KEY)).toBeNull();
  });

  it("reset from version 0 is a no-op, unless someone saved meanwhile", async () => {
    expect(await resetSiteContent(KEY, 0)).toEqual({ ok: true, version: 0 });
    await saveSiteContent(KEY, edited, 0);
    expect(await resetSiteContent(KEY, 0)).toEqual({ ok: false, reason: "conflict" });
  });
});
