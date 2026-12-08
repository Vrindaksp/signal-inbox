import type { WatchedEmail } from "@/lib/types";
import { db, iso } from "../db";

// Unread Priority, My Team and HR mail the person should hear about before it is a week old.
// Subject and sender only. These calls never fail the page or the sync: if the table is missing
// (code deployed before `npm run db:migrate`) the list is just empty.

export interface WatchedInput {
  emailId: string;
  subject: string;
  from: string;
  bucket: WatchedEmail["bucket"];
  receivedAt: string;
}

export async function listWatched(userId: string): Promise<WatchedEmail[]> {
  try {
    const rows = await db()`
      select email_id, subject, sender, bucket, received_at
      from watched_emails
      where user_id = ${userId} and not hidden
      order by received_at asc`;
    return rows.map((row) => ({
      id: row.email_id,
      subject: row.subject,
      from: row.sender,
      bucket: row.bucket as WatchedEmail["bucket"],
      receivedAt: iso(row.received_at),
    }));
  } catch (err) {
    console.error("Could not read watched emails:", err);
    return [];
  }
}

/**
 * Make the stored list match the latest sync: add new emails, refresh existing ones (keeping any
 * "hide" the person chose) and drop the ones that are no longer unread or no longer in these buckets.
 */
export async function saveWatched(userId: string, emails: WatchedInput[]): Promise<void> {
  try {
    await db()`
      insert into watched_emails (user_id, email_id, subject, sender, bucket, received_at)
      select ${userId}::uuid, t.email_id, t.subject, t.sender, t.bucket, t.received_at::timestamptz
      from unnest(
        ${emails.map((e) => e.emailId)}::text[],
        ${emails.map((e) => e.subject)}::text[],
        ${emails.map((e) => e.from)}::text[],
        ${emails.map((e) => e.bucket)}::text[],
        ${emails.map((e) => e.receivedAt)}::text[]
      ) as t(email_id, subject, sender, bucket, received_at)
      on conflict (user_id, email_id) do update
        set subject = excluded.subject, sender = excluded.sender,
            bucket = excluded.bucket, received_at = excluded.received_at`;
    await db()`
      delete from watched_emails
      where user_id = ${userId} and not (email_id = any(${emails.map((e) => e.emailId)}::text[]))`;
  } catch (err) {
    console.error("Could not save watched emails:", err);
  }
}

/** "Stop reminding me about this email." It stays hidden until it leaves the list. */
export async function hideWatched(userId: string, emailId: string): Promise<boolean> {
  const rows = await db()`
    update watched_emails set hidden = true
    where user_id = ${userId} and email_id = ${emailId}
    returning email_id`;
  return rows.length > 0;
}
