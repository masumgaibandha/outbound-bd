import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

/*
 * Share card for the Email Deliverability Checker (LinkedIn, Facebook, X).
 * Brand palette from src/app/globals.css: canvas #FDFBF6, ink #1A1815 and
 * terracotta #B4462A as the one accent.
 *
 * Fonts are Inter 400 and 700 from the @fontsource/inter npm package, read
 * from disk, so the build never fetches a font over the network. The
 * default ImageResponse font has no bold weight, which is why the headline
 * used to render regular. Satori reads .woff, not .woff2.
 */

export const alt = "Free Email Deliverability Checker: check SPF, DKIM, DMARC and MX in seconds. Outbound BD.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CANVAS = "#FDFBF6";
const INK = "#1A1815";
const ACCENT = "#B4462A";

const FONT_DIR = join(process.cwd(), "node_modules", "@fontsource", "inter", "files");

export default async function Image() {
  const [interRegular, interBold] = await Promise.all([
    readFile(join(FONT_DIR, "inter-latin-400-normal.woff")),
    readFile(join(FONT_DIR, "inter-latin-700-normal.woff")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "80px 88px",
          background: CANVAS,
          color: INK,
          fontFamily: "Inter",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: -0.5 }}>
          <span>Outbound&nbsp;</span>
          <span style={{ color: ACCENT }}>BD</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", width: 96, height: 6, borderRadius: 3, background: ACCENT, marginBottom: 36 }} />
          <div style={{ display: "flex", fontSize: 80, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 1000 }}>
            Free Email Deliverability Checker
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 38, fontWeight: 400, lineHeight: 1.3, opacity: 0.72 }}>
            Check SPF, DKIM, DMARC and MX in seconds
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: interRegular, weight: 400, style: "normal" },
        { name: "Inter", data: interBold, weight: 700, style: "normal" },
      ],
    },
  );
}
