import type { ReactNode } from "react";

import { MasterclassAnnouncementBanner } from "@/components/public/masterclass-announcement-banner";
import { SiteFooter } from "@/components/public/site-footer";
import { SHOW_MASTERCLASS_BANNER } from "@/components/public/site-config";
import { SiteHeader } from "@/components/public/site-header";
import { LazyTrackingGate } from "@/components/public/tracking-gate-lazy";
import { isRegistrationEnabled } from "@/lib/masterclass/env";

export default function PublicLayout({ children }: { children: ReactNode }) {
  // Resolved server-side, once, per request — the client banner component
  // never reads MASTERCLASS_REGISTRATION_ENABLED (or any env var) itself,
  // and isn't even mounted when this is false, so there's no client-side
  // toggle that could flash the banner after hydration.
  // SHOW_MASTERCLASS_BANNER (site-config.ts) is the banner-only switch.
  const showMasterclassBanner = SHOW_MASTERCLASS_BANNER && isRegistrationEnabled();

  return (
    <>
      {/* Client Component — see its own doc comment for why this stays out of the server render entirely (keeps every public page statically generated). Loaded lazily, outside the first-load JS (see tracking-gate-lazy.tsx). */}
      <LazyTrackingGate />
      {showMasterclassBanner ? <MasterclassAnnouncementBanner /> : null}
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
