import { BUCKET_LABELS, type BucketId, type DashboardData } from "./types";

// Global instant search. Everything searchable is already in memory, so it
// runs on every keystroke with no network round trip.

export type HitKind = "bucket" | "deadline" | "todo" | "reminder" | "note";

export interface SearchHit {
  kind: HitKind;
  /** Element id for items; the bucket id for buckets. */
  id: string;
  title: string;
  detail: string;
  bucket?: BucketId;
}

export const HIT_LABELS: Record<HitKind, string> = {
  bucket: "Buckets",
  deadline: "Detected deadlines",
  todo: "To-dos",
  reminder: "Reminders",
  note: "Notes",
};

const PER_KIND = 5;

/** Every whitespace-separated term must appear somewhere in the haystack. */
function matches(terms: string[], ...fields: (string | null | undefined)[]): boolean {
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

export function searchAll(query: string, data: DashboardData): SearchHit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const hits: SearchHit[] = [];
  const add = (kind: HitKind, list: SearchHit[]) => hits.push(...list.slice(0, PER_KIND));

  add(
    "bucket",
    data.buckets
      .filter((b) => matches(terms, BUCKET_LABELS[b.bucket], b.digest))
      .map((b) => ({
        kind: "bucket" as const,
        id: b.bucket,
        bucket: b.bucket,
        title: `${BUCKET_LABELS[b.bucket]} (${b.count})`,
        detail: b.digest,
      })),
  );
  add(
    "deadline",
    data.deadlines
      .filter((d) => matches(terms, d.title, d.sourceSubject, d.sourceFrom, d.dueText))
      .map((d) => ({ kind: "deadline" as const, id: d.id, title: d.title, detail: d.sourceSubject ?? "" })),
  );
  add(
    "todo",
    data.todos
      .filter((t) => matches(terms, t.title))
      .map((t) => ({ kind: "todo" as const, id: t.id, title: t.title, detail: t.status === "done" ? "Done" : "Open" })),
  );
  add(
    "reminder",
    data.reminders
      .filter((r) => matches(terms, r.title))
      .map((r) => ({ kind: "reminder" as const, id: r.id, title: r.title, detail: "" })),
  );
  add(
    "note",
    data.notes
      .filter((n) => matches(terms, n.content))
      .map((n) => ({ kind: "note" as const, id: n.id, title: n.content.split("\n")[0].slice(0, 90), detail: "" })),
  );
  return hits;
}
