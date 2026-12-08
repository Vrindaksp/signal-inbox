import type { ActivityEntry, ActivityKind, AdminPerson, AdminSettings } from "@/lib/types";
import { db, iso, isoOrNull, type Row } from "../db";

// Queries behind the admin page. They hold counts, addresses and settings, never email content.

const NO_RULES: AdminSettings = { allowedDomains: [], monthlyTokenLimit: null };

function splitDomains(raw: string): string[] {
  return raw
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * The organisation's rules. If the admin tables do not exist yet (code deployed before
 * `npm run db:migrate`), this returns "no rules" so sign-in and syncing keep working.
 */
export async function loadSettings(): Promise<AdminSettings> {
  try {
    const rows = await db()`select allowed_domains, monthly_token_limit from org_settings where id = true`;
    const row = rows[0];
    if (!row) return NO_RULES;
    return {
      allowedDomains: splitDomains(row.allowed_domains ?? ""),
      monthlyTokenLimit: row.monthly_token_limit == null ? null : Number(row.monthly_token_limit),
    };
  } catch {
    return NO_RULES;
  }
}

export async function saveSettings(settings: AdminSettings): Promise<void> {
  await db()`
    update org_settings set
      allowed_domains     = ${settings.allowedDomains.join(",")},
      monthly_token_limit = ${settings.monthlyTokenLimit}::integer,
      updated_at          = now()
    where id = true`;
}

/** Throws unless the admin tables and columns exist. */
export async function assertAdminSchema(): Promise<void> {
  await db()`select 1 from org_settings limit 1`;
  await db()`select blocked_at from user_profiles limit 1`;
  await db()`select 1 from activity_log limit 1`;
}

export interface ActivityInput {
  kind: ActivityKind;
  userId?: string | null;
  actor: string;
  action: string;
  subject?: string;
  scanned?: number | null;
  tokens?: number | null;
}

/** Record an event. Logging must never break the action it describes, so failures are swallowed. */
export async function logActivity(entry: ActivityInput): Promise<void> {
  try {
    await db()`
      insert into activity_log (kind, user_id, actor, action, subject, scanned, tokens)
      values (${entry.kind}, ${entry.userId ?? null}::uuid, ${entry.actor}, ${entry.action},
              ${entry.subject ?? ""}, ${entry.scanned ?? null}::integer, ${entry.tokens ?? null}::integer)`;
  } catch (err) {
    console.error("Could not write the activity log:", err);
  }
}

/** Gemini tokens this person's syncs used in the last 30 days (0 if the log is not set up yet). */
export async function tokensUsed30d(userId: string): Promise<number> {
  try {
    const rows = await db()`
      select coalesce(sum(tokens), 0) as tokens from activity_log
      where kind = 'sync' and user_id = ${userId} and at > now() - interval '30 days'`;
    return Number(rows[0]?.tokens ?? 0);
  } catch {
    return 0;
  }
}

function toPerson(
  row: Row,
  viewerId: string,
  isAdmin: (email: string) => boolean,
  isViewer: (email: string) => boolean,
): AdminPerson {
  const email = String(row.google_email);
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    email,
    isAdmin: isAdmin(email),
    isViewer: isViewer(email),
    isYou: row.id === viewerId,
    blocked: row.blocked_at != null,
    joinedAt: iso(row.created_at),
    lastSyncedAt: isoOrNull(row.last_synced_at),
    lastSyncScanned: row.last_sync_scanned == null ? null : Number(row.last_sync_scanned),
    syncs30d: Number(row.syncs),
    tokens30d: Number(row.tokens),
  };
}

/** Everyone who has connected Gmail, most recently active first, with their last-30-day usage. */
export async function listPeople(
  viewerId: string,
  isAdmin: (email: string) => boolean,
  isViewer: (email: string) => boolean,
): Promise<AdminPerson[]> {
  const rows = await db()`
    select p.id, p.name, p.role, p.google_email, p.blocked_at, p.created_at,
           p.last_synced_at, p.last_sync_scanned,
           coalesce(a.syncs, 0) as syncs, coalesce(a.tokens, 0) as tokens
    from user_profiles p
    left join (
      select user_id, count(*) as syncs, coalesce(sum(tokens), 0) as tokens
      from activity_log
      where kind = 'sync' and user_id is not null and at > now() - interval '30 days'
      group by user_id
    ) a on a.user_id = p.id
    where p.google_email is not null
    order by p.last_synced_at desc nulls last, p.created_at desc`;
  return rows.map((row) => toPerson(row, viewerId, isAdmin, isViewer));
}

export async function countVisitors(): Promise<number> {
  const rows = await db()`select count(*) as n from user_profiles where google_email is null`;
  return Number(rows[0]?.n ?? 0);
}

/** Whole-organisation usage for the last 30 days, including people who have since been removed. */
export async function usageTotals30d(): Promise<{ syncs: number; emails: number; tokens: number }> {
  const rows = await db()`
    select count(*) as syncs, coalesce(sum(scanned), 0) as emails, coalesce(sum(tokens), 0) as tokens
    from activity_log where kind = 'sync' and at > now() - interval '30 days'`;
  const row = rows[0] ?? {};
  return { syncs: Number(row.syncs ?? 0), emails: Number(row.emails ?? 0), tokens: Number(row.tokens ?? 0) };
}

export async function recentActivity(limit = 100): Promise<ActivityEntry[]> {
  const rows = await db()`
    select id, at, kind, actor, action, subject, scanned, tokens
    from activity_log order by at desc, id desc limit ${limit}`;
  return rows.map((row) => ({
    id: String(row.id),
    at: iso(row.at),
    kind: row.kind as ActivityKind,
    actor: row.actor,
    action: row.action,
    subject: row.subject,
    scanned: row.scanned == null ? null : Number(row.scanned),
    tokens: row.tokens == null ? null : Number(row.tokens),
  }));
}

/** Drop a person's sync and sign-in rows (their admin-action history stays for the audit trail). */
export async function deleteUsageRows(userId: string): Promise<void> {
  await db()`delete from activity_log where user_id = ${userId} and kind in ('sync', 'connect')`;
}
