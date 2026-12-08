import type { Reminder } from "@/lib/types";
import { db, iso, type Row } from "../db";

function toReminder(row: Row): Reminder {
  return {
    id: row.id,
    title: row.title,
    remindAt: iso(row.remind_at),
    syncedToGoogle: Boolean(row.google_event_id),
  };
}

/** Upcoming reminders, plus anything from the last day so "just passed" is still visible. */
export async function listReminders(userId: string): Promise<Reminder[]> {
  const rows = await db()`
    select * from calendar_reminders
    where user_id = ${userId} and remind_at > now() - interval '1 day'
    order by remind_at asc
    limit 50`;
  return rows.map(toReminder);
}

export async function createReminder(
  userId: string,
  input: { title: string; remindAt: string; googleEventId?: string | null },
): Promise<Reminder> {
  const rows = await db()`
    insert into calendar_reminders (user_id, title, remind_at, google_event_id)
    values (${userId}, ${input.title}, ${input.remindAt}::timestamptz, ${input.googleEventId ?? null})
    returning *`;
  return toReminder(rows[0]);
}

export async function deleteReminder(userId: string, id: string): Promise<boolean> {
  const rows = await db()`delete from calendar_reminders where id = ${id} and user_id = ${userId} returning id`;
  return rows.length > 0;
}
