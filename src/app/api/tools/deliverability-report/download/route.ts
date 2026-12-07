import { renderDeliverabilityReportPdf, reportFileName } from "@/lib/tools/deliverability/report-pdf";
import { downloadTokenMatches, findCheckByPublicId } from "@/lib/tools/tool-checks-repository";

/**
 * The PDF download offered after a report request. Needs the result id and
 * the download token that request created, so the report form can't be
 * skipped by guessing a URL. Works while the result is stored (24 hours).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  const token = url.searchParams.get("token");

  try {
    const stored = await findCheckByPublicId(id);
    if (!stored || !downloadTokenMatches(stored.downloadToken, token)) {
      return new Response("This report has expired or the link is wrong. Run the check again.", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    const pdf = await renderDeliverabilityReportPdf({ result: stored.result });
    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${reportFileName(stored.result.domain)}"`,
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (error) {
    console.error(
      JSON.stringify({ event: "tool_report_download_failed", errorCode: error instanceof Error ? error.name : "UNKNOWN" }),
    );
    return new Response("Something went wrong. Please try again shortly.", { status: 500 });
  }
}
