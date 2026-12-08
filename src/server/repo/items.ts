import type { ActionItem, ActionStatus } from "@/lib/types";
import { db, iso, isoOrNull, type Row } from "../db";

function toItem(row: Row): ActionItem {
  return {
    id: row.id,
    title: row.title,
    status: row.status as ActionStatus,
    dueAt: isoOrNull(row.due_at),
    dueText: row.due_text ?? null,
    sourceSubject: row.source_subject ?? null,
    sourceFrom: row.source_from ?? null,
    why: row.why ?? null,
    evidence: row.evidence ?? null,
    onCalendar: row.on_calendar,
    createdAt: iso(row.created_at),
  };
}

/** Deadlines detected in email that the user has not acted on yet. */
export async function listDeadlines(userId: string): Promise<ActionItem[]> {
  const rows = await db()`
    select * from action_items
    where user_id = ${userId} and status = 'detected'
    order by due_at asc nulls last, created_at desc
    limit 50`;
  return rows.map(toItem);
}

/** The to-do list: open tasks first, then completed ones. */
export async function listTodos(userId: string): Promise<ActionItem[]> {
  const rows = await db()`
    select * from action_items
    where user_id = ${userId} and status in ('todo', 'done')
    order by (status = 'done'), created_at desc
    limit 100`;
  return rows.map(toItem);
}

export async function createTodo(
  userId: string,
  input: { title: string; dueAt?: string | null },
): Promise<ActionItem> {
  const rows = await db()`
    insert into action_items (user_id, title, status, due_at)
    values (${userId}, ${input.title}, 'todo', ${input.dueAt ?? null}::timestamptz)
    returning *`;
  return toItem(rows[0]);
}

export async function updateItem(
  userId: string,
  id: string,
  patch: { status?: ActionStatus; title?: string },
): Promise<ActionItem | null> {
  const rows = await db()`
    update action_items set
      status     = coalesce(${patch.status ?? null}::text, status),
      title      = coalesce(${patch.title ?? null}::text, title),
      updated_at = now()
    where id = ${id} and user_id = ${userId}
    returning *`;
  return rows[0] ? toItem(rows[0]) : null;
}

export async function markOnCalendar(userId: string, id: string): Promise<void> {
  await db()`update action_items set on_calendar = true, updated_at = now() where id = ${id} and user_id = ${userId}`;
}

export async function deleteItem(userId: string, id: string): Promise<boolean> {
  const rows = await db()`delete from action_items where id = ${id} and user_id = ${userId} returning id`;
  return rows.length > 0;
}

export interface DetectedInput {
  emailId: string;
  title: string;
  dueAt: string | null;
  dueText: string | null;
  subject: string;
  from: string;
  why: string | null;
  /** A phrase confirmed to appear in the email. */
  evidence: string | null;
}

/**
 * Store deadlines found by a sync, one email at a time.
 *
 * Gemini words a title differently from one sync to the next, so the unique index on
 * (user, email, title) alone would let the same deadline in twice. So for each scanned email:
 *  - if you have already acted on it (moved to to-do, done, dismissed), it is left alone and
 *    nothing new is stored for it: re-syncing never resurrects what you dealt with;
 *  - otherwise the new deadlines update the undecided ones from the earlier scan in place (same
 *    title first, then by position), so their ids and "on calendar" flag survive, and any extra
 *    new ones are inserted. Undecided ones the new scan no longer finds are removed.
 */
export async function insertDetected(userId: string, items: DetectedInput[]): Promise<void> {
  if (items.length === 0) return;
  const sql = db();
  const emailIds = [...new Set(items.map((item) => item.emailId))];
  const existing = await sql`
    select id, source_email_id, title, status from action_items
    where user_id = ${userId}::uuid and source_email_id = any(${emailIds}::text[])
    order by created_at, id`;

  const handled = new Set<string>();
  const undecided = new Map<string, { id: string; title: string }[]>();
  for (const row of existing) {
    if (row.status !== "detected") handled.add(row.source_email_id);
    else undecided.set(row.source_email_id, [...(undecided.get(row.source_email_id) ?? []), { id: row.id, title: row.title }]);
  }

  const statements = [];
  for (const emailId of emailIds) {
    if (handled.has(emailId)) continue;
    const fresh = items.filter((item) => item.emailId === emailId);
    const old = [...(undecided.get(emailId) ?? [])];

    // Pair each new deadline with an old one: same title first, then whatever is left in order.
    const pairs: { item: DetectedInput; id: string | null }[] = [];
    const unmatched: DetectedInput[] = [];
    for (const item of fresh) {
      const at = old.findIndex((o) => o.title.toLowerCase() === item.title.toLowerCase());
      if (at >= 0) pairs.push({ item, id: old.splice(at, 1)[0].id });
      else unmatched.push(item);
    }
    for (const item of unmatched) pairs.push({ item, id: old.shift()?.id ?? null });

    for (const { item, id } of pairs) {
      statements.push(
        id
          ? sql`
              update action_items set
                title = ${item.title}, due_at = ${item.dueAt}::timestamptz, due_text = ${item.dueText},
                source_subject = ${item.subject}, source_from = ${item.from}, why = ${item.why}, evidence = ${item.evidence}
              where id = ${id}::uuid and user_id = ${userId}::uuid and status = 'detected'`
          : sql`
              insert into action_items
                (user_id, title, status, due_at, due_text, source_email_id, source_subject, source_from, why, evidence)
              values
                (${userId}::uuid, ${item.title}, 'detected', ${item.dueAt}::timestamptz, ${item.dueText},
                 ${item.emailId}, ${item.subject}, ${item.from}, ${item.why}, ${item.evidence})
              on conflict do nothing`,
      );
    }
    // Undecided deadlines from the last scan that this one did not find again.
    for (const gone of old) {
      statements.push(sql`delete from action_items where id = ${gone.id}::uuid and user_id = ${userId}::uuid and status = 'detected'`);
    }
  }
  if (statements.length > 0) await sql.transaction(statements);
}
