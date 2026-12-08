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
}

/**
 * Store deadlines found by a sync. A unique index on (user, email, title) makes
 * this idempotent, so re-syncing never resurrects items already moved or dismissed.
 */
export async function insertDetected(userId: string, items: DetectedInput[]): Promise<void> {
  if (items.length === 0) return;
  const sql = db();
  await sql.transaction(
    items.map(
      (item) => sql`
        insert into action_items
          (user_id, title, status, due_at, due_text, source_email_id, source_subject, source_from)
        values
          (${userId}, ${item.title}, 'detected', ${item.dueAt}::timestamptz, ${item.dueText},
           ${item.emailId}, ${item.subject}, ${item.from})
        on conflict do nothing`,
    ),
  );
}
