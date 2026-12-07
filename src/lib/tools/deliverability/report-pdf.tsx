import "server-only";

import { Document, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";

import { CALENDLY_URL } from "@/components/public/site-config";
import {
  SCORING_SUMMARY,
  SECTION_WEIGHTS,
  isScored,
  scoreVerdict,
  sectionStatusLabel,
  type CheckStatus,
  type DeliverabilityResult,
} from "@/lib/tools/deliverability/result";

/**
 * The "full PDF report" for one deliverability check, built from the
 * stored result (never re-checked), in the site's colours. The PDF's
 * built-in Times (headings, standing in for Playfair Display) and
 * Helvetica (body) are used, so no font files have to ship with the
 * function.
 */

const COLORS = {
  canvas: "#fdfbf6",
  surface: "#ffffff",
  ink: "#1a1815",
  muted: "#57534e",
  hairline: "#e7e1d4",
  action: "#b4462a",
  accent: "#f7efc9",
  accentInk: "#5c4a12",
  success: "#2f6a3f",
  error: "#a8202f",
};

const STATUS_COLORS: Record<CheckStatus, { background: string; color: string }> = {
  pass: { background: "#e3eee6", color: COLORS.success },
  partial: { background: COLORS.accent, color: COLORS.accentInk },
  fail: { background: "#f6e1e3", color: COLORS.error },
  "timed-out": { background: "#efebe3", color: COLORS.muted },
  "not-checked": { background: "#efebe3", color: COLORS.muted },
};

/** The audit booking link. Absolute, since it is printed in a PDF. */
export const REPORT_BOOKING_URL = CALENDLY_URL || "https://outboundbd.com/contact";
export const REPORT_CTA_LABEL = "Want this fixed? Book a free 15-minute audit";

const styles = StyleSheet.create({
  page: { backgroundColor: COLORS.canvas, color: COLORS.ink, fontFamily: "Helvetica", fontSize: 10, padding: 40, paddingBottom: 56 },
  brandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: COLORS.hairline, paddingBottom: 12 },
  brand: { fontFamily: "Times-Bold", fontSize: 16, color: COLORS.ink },
  brandDot: { color: COLORS.action },
  eyebrow: { fontSize: 8, letterSpacing: 1.5, color: COLORS.muted, textTransform: "uppercase" },
  title: { fontFamily: "Times-Bold", fontSize: 24, marginTop: 22 },
  subtitle: { color: COLORS.muted, marginTop: 4 },
  scoreCard: { marginTop: 20, backgroundColor: COLORS.ink, borderRadius: 10, padding: 20, flexDirection: "row", alignItems: "center" },
  scoreNumber: { fontFamily: "Times-Bold", fontSize: 40, color: "#f5f1e8" },
  scoreOutOf: { fontSize: 12, color: "#a8a296", marginLeft: 4, marginTop: 18 },
  scoreText: { marginLeft: 24, flex: 1 },
  scoreVerdict: { fontFamily: "Times-Bold", fontSize: 16, color: "#f5f1e8" },
  scoreNote: { color: "#a8a296", marginTop: 4, lineHeight: 1.4 },
  notice: { marginTop: 14, padding: 10, borderRadius: 8, backgroundColor: "#f6e1e3", color: COLORS.error },
  section: { marginTop: 14, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.hairline, borderRadius: 10, padding: 14 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionName: { fontFamily: "Times-Bold", fontSize: 14 },
  pill: { fontSize: 8, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, fontFamily: "Helvetica-Bold" },
  summary: { marginTop: 6, lineHeight: 1.4 },
  detail: { marginTop: 4, fontFamily: "Courier", fontSize: 8, color: COLORS.muted, lineHeight: 1.3 },
  fixBox: { marginTop: 8, borderLeftWidth: 3, borderLeftColor: COLORS.action, paddingLeft: 8 },
  fixLabel: { fontFamily: "Helvetica-Bold", fontSize: 8, color: COLORS.action, letterSpacing: 1, textTransform: "uppercase" },
  fixText: { marginTop: 2, lineHeight: 1.45 },
  tipBox: { marginTop: 8, borderLeftWidth: 3, borderLeftColor: COLORS.hairline, paddingLeft: 8 },
  tipLabel: { fontFamily: "Helvetica-Bold", fontSize: 8, color: COLORS.muted, letterSpacing: 1, textTransform: "uppercase" },
  sectionMeta: { flexDirection: "row", alignItems: "center" },
  points: { fontSize: 9, color: COLORS.muted, marginRight: 8 },
  link: { color: COLORS.action },
  cta: { marginTop: 22, backgroundColor: COLORS.action, borderRadius: 10, padding: 18 },
  ctaTitle: { fontFamily: "Times-Bold", fontSize: 15, color: "#ffffff" },
  ctaText: { color: "#ffffff", marginTop: 4, lineHeight: 1.4 },
  ctaLink: { color: "#ffffff", marginTop: 8, fontFamily: "Helvetica-Bold", textDecoration: "underline" },
  footer: { position: "absolute", bottom: 24, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: COLORS.muted },
});

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });

export interface ReportPdfInput {
  result: DeliverabilityResult;
  /** Who asked for it, for the cover line. */
  name?: string;
}

function ReportDocument({ result, name }: ReportPdfInput) {
  const checked = dateFormat.format(new Date(result.checkedAt));
  return (
    <Document title={`Email deliverability report: ${result.domain}`} author="Outbound BD" creator="Outbound BD">
      <Page size="A4" style={styles.page}>
        <View style={styles.brandRow}>
          <Text style={styles.brand}>
            Outbound BD<Text style={styles.brandDot}>.</Text>
          </Text>
          <Text style={styles.eyebrow}>Free Email Deliverability Checker</Text>
        </View>

        <Text style={styles.title}>Email deliverability report</Text>
        <Text style={styles.subtitle}>
          {result.domain} · checked {checked} UTC{name ? ` · prepared for ${name}` : ""}
        </Text>

        <View style={styles.scoreCard}>
          <View style={{ flexDirection: "row" }}>
            <Text style={styles.scoreNumber}>{result.score ?? "N/A"}</Text>
            {result.score !== null ? <Text style={styles.scoreOutOf}>/100</Text> : null}
          </View>
          <View style={styles.scoreText}>
            <Text style={styles.scoreVerdict}>{scoreVerdict(result.score)}</Text>
            <Text style={styles.scoreNote}>{SCORING_SUMMARY}</Text>
          </View>
        </View>

        {!result.domainFound ? (
          <Text style={styles.notice}>
            We couldn&apos;t find {result.domain} in DNS at all. Check the spelling, or whether the domain has expired.
          </Text>
        ) : null}

        {result.sections.map((section) => (
          <View key={section.key} style={styles.section} wrap={false}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionName}>{section.name}</Text>
              <View style={styles.sectionMeta}>
                {isScored(section) && section.points !== undefined ? (
                  <Text style={styles.points}>
                    {section.points} of {SECTION_WEIGHTS[section.key]} points
                  </Text>
                ) : null}
                <Text style={[styles.pill, STATUS_COLORS[section.status]]}>{sectionStatusLabel(section).toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.summary}>{section.summary}</Text>
            {section.details.map((detail) => (
              <Text key={detail} style={styles.detail}>
                {detail}
              </Text>
            ))}
            {section.fix ? (
              <View style={styles.fixBox}>
                <Text style={styles.fixLabel}>How to fix it</Text>
                <Text style={styles.fixText}>{section.fix}</Text>
              </View>
            ) : null}
            {section.tip ? (
              <View style={styles.tipBox}>
                <Text style={styles.tipLabel}>Tip</Text>
                <Text style={styles.fixText}>{section.tip}</Text>
              </View>
            ) : null}
            {section.link ? (
              <Link src={section.link.href} style={[styles.summary, styles.link]}>
                {section.link.label}
              </Link>
            ) : null}
          </View>
        ))}

        <View style={styles.cta} wrap={false}>
          <Text style={styles.ctaTitle}>{REPORT_CTA_LABEL}</Text>
          <Text style={styles.ctaText}>
            We&apos;ll go through this report with you, fix what matters first, and make sure your cold email reaches
            the inbox.
          </Text>
          <Link src={REPORT_BOOKING_URL} style={styles.ctaLink}>
            {REPORT_BOOKING_URL}
          </Link>
        </View>

        <View style={styles.footer} fixed>
          <Text>outboundbd.com/tools</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderDeliverabilityReportPdf(input: ReportPdfInput): Promise<Buffer> {
  return renderToBuffer(<ReportDocument {...input} />);
}

export function reportFileName(domain: string): string {
  return `deliverability-report-${domain.replace(/[^a-z0-9.-]/gi, "-")}.pdf`;
}
