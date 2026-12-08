// Small pure helpers that let code check what Gemini claims. Kept free of I/O so
// they are easy to test.

/** Lower-case, straighten typographic punctuation and collapse whitespace. */
export function normalizeForQuote(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True when `quote` appears word for word (ignoring case, spacing and typographic
 * punctuation) inside one of `sources`. Surrounding quote marks and ellipses are
 * ignored, and a quote shorter than 4 characters never counts: it proves nothing.
 */
export function quoteFound(quote: string, sources: string[]): boolean {
  const q = normalizeForQuote(quote).replace(/^[.…\s"']+|[.…\s"']+$/g, "");
  if (q.length < 4) return false;
  return normalizeForQuote(sources.join(" ")).includes(q);
}

export interface ParsedSender {
  /** Lower-cased address; the key a sender rule is stored under. */
  email: string;
  /** Display name, falling back to the part before the @. */
  name: string;
}

/** Split a From header such as `Dana Lee <dana@acme.test>` into address and name. */
export function parseSender(from: string): ParsedSender {
  const angle = from.match(/<([^>]+)>/);
  const email = (angle ? angle[1] : from).trim().toLowerCase();
  const rawName = (angle ? from.slice(0, angle.index) : "").replace(/^[\s"']+|[\s"']+$/g, "").trim();
  const local = email.split("@")[0] || email || "unknown";
  return { email: email || "unknown", name: rawName || local };
}
