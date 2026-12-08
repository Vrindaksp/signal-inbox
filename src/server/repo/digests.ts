import { BUCKETS, type BucketDigest, type BucketId } from "@/lib/types";
import { db } from "../db";

/** All eight buckets in display order, zero-filled for ones never synced. */
export async function listDigests(userId: string): Promise<BucketDigest[]> {
  const rows = await db()`select bucket, count, digest from category_digests where user_id = ${userId}`;
  const byBucket = new Map(rows.map((r) => [r.bucket as BucketId, r]));
  return BUCKETS.map((bucket) => {
    const row = byBucket.get(bucket);
    return { bucket, count: Number(row?.count ?? 0), digest: String(row?.digest ?? "") };
  });
}

/** Replace all bucket counts and digests for the user in one statement. */
export async function saveDigests(userId: string, digests: BucketDigest[]): Promise<void> {
  await db()`
    insert into category_digests (user_id, bucket, count, digest, updated_at)
    select ${userId}::uuid, t.bucket, t.count, t.digest, now()
    from unnest(
      ${digests.map((d) => d.bucket)}::text[],
      ${digests.map((d) => d.count)}::int[],
      ${digests.map((d) => d.digest)}::text[]
    ) as t(bucket, count, digest)
    on conflict (user_id, bucket) do update
      set count = excluded.count, digest = excluded.digest, updated_at = now()`;
}
