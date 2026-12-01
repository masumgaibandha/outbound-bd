"use client";

import dynamic from "next/dynamic";

/**
 * TrackingGate, loaded as its own chunk after hydration instead of in the
 * first-load JavaScript. It renders nothing on the server and decides
 * everything from `document.cookie` on the client, so splitting it out
 * changes no markup: the consent banner (or pixel) simply mounts a moment
 * later, once its small chunk arrives, and never shows a wrong state first.
 */
export const LazyTrackingGate = dynamic(
  () => import("@/components/public/tracking-gate").then((mod) => mod.TrackingGate),
  { ssr: false },
);
