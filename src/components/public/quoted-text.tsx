/**
 * A review quote with inline terracotta quotation marks: the opening mark
 * sits directly before the first word and the closing mark right after the
 * last, on the same lines as the text. The marks are slightly larger than
 * the text but sit on its baseline; `leading-0` keeps the larger glyph from
 * making the first or last line taller than the others. The quote itself
 * is its own span so its exact text stays queryable.
 */
export function QuotedText({ quote, tone }: { quote: string; tone: "light" | "dark" }) {
  // The body face's own quote glyph, so the mark's top lines up with the
  // text's cap height; Playfair's glyph either looked too small or, scaled
  // up, floated above the line.
  const markClass = `align-baseline text-[1.25em] leading-0 font-semibold ${
    tone === "dark" ? "text-action-dark" : "text-action"
  }`;
  return (
    <p>
      <span aria-hidden="true" className={`${markClass} mr-0.5`}>
        &ldquo;
      </span>
      <span>{quote}</span>
      <span aria-hidden="true" className={`${markClass} ml-0.5`}>
        &rdquo;
      </span>
    </p>
  );
}
