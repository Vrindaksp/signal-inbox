import type { SenderRule, TriageBucket } from "@/lib/types";
import { db } from "../db";

/** The user's "always file this sender here" rules. */
export async function listRules(userId: string): Promise<SenderRule[]> {
  const rows = await db()`select sender, bucket from sender_rules where user_id = ${userId} order by created_at desc`;
  return rows.map((r) => ({ sender: String(r.sender), bucket: r.bucket as TriageBucket }));
}

export async function upsertRule(userId: string, sender: string, bucket: TriageBucket): Promise<void> {
  await db()`
    insert into sender_rules (user_id, sender, bucket)
    values (${userId}, ${sender}, ${bucket})
    on conflict (user_id, sender) do update set bucket = excluded.bucket`;
}

export async function deleteRule(userId: string, sender: string): Promise<boolean> {
  const rows = await db()`delete from sender_rules where user_id = ${userId} and sender = ${sender} returning sender`;
  return rows.length > 0;
}
