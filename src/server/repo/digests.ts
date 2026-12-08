import { BUCKETS, type BucketDigest, type BucketId, type SenderStat } from "@/lib/types";
import { db } from "../db";

/** jsonb comes back parsed from some drivers and as text from others. */
function toSenders(value: unknown): SenderStat[] {
  let raw: unknown = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is SenderStat => Boolean(s) && typeof s.sender === "string" && typeof s.count === "number")
    .map((s) => ({ sender: s.sender, name: typeof s.name === "string" ? s.name : s.sender, count: s.count }));
}

/** All eight buckets in display order, zero-filled for ones never synced. */
export async function listDigests(userId: string): Promise<BucketDigest[]> {
  const rows = await db()`select bucket, count, digest, senders from category_digests where user_id = ${userId}`;
  const byBucket = new Map(rows.map((r) => [r.bucket as BucketId, r]));
  return BUCKETS.map((bucket) => {
    const row = byBucket.get(bucket);
    return {
      bucket,
      count: Number(row?.count ?? 0),
      digest: String(row?.digest ?? ""),
      senders: toSenders(row?.senders),
    };
  });
}

/** Replace all bucket counts, digests and top senders for the user in one statement. */
export async function saveDigests(userId: string, digests: BucketDigest[]): Promise<void> {
  await db()`
    insert into category_digests (user_id, bucket, count, digest, senders, updated_at)
    select ${userId}::uuid, t.bucket, t.count, t.digest, t.senders::jsonb, now()
    from unnest(
      ${digests.map((d) => d.bucket)}::text[],
      ${digests.map((d) => d.count)}::int[],
      ${digests.map((d) => d.digest)}::text[],
      ${digests.map((d) => JSON.stringify(d.senders))}::text[]
    ) as t(bucket, count, digest, senders)
    on conflict (user_id, bucket) do update
      set count = excluded.count, digest = excluded.digest, senders = excluded.senders, updated_at = now()`;
}
