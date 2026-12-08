import type { Profile, Theme } from "@/lib/types";
import { everyoneCanView, isAdminEmail, isViewerEmail } from "../admin-access";
import { db, isoOrNull, type Row } from "../db";

/** A profile plus the encrypted Gmail refresh token. Never send this to the browser. */
export interface UserRecord extends Profile {
  googleRefreshTokenEnc: string | null;
  /** Set while an admin has paused this person's access. */
  blockedAt: string | null;
}

function toUser(row: Row): UserRecord {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    email: row.email ?? null,
    theme: row.theme as Theme,
    autoBriefing: row.auto_briefing,
    timezone: row.timezone,
    googleEmail: row.google_email ?? null,
    googleConnected: Boolean(row.google_refresh_token),
    lastSyncedAt: isoOrNull(row.last_synced_at),
    lastSyncScanned: row.last_sync_scanned == null ? null : Number(row.last_sync_scanned),
    lastSyncTokens: row.last_sync_tokens == null ? null : Number(row.last_sync_tokens),
    isAdmin: isAdminEmail(row.google_email),
    // With ADMIN_VIEWER_EMAILS=* everyone gets the switch; the console still asks them to connect Google first.
    canViewAdmin: isAdminEmail(row.google_email) || isViewerEmail(row.google_email) || everyoneCanView(),
    googleRefreshTokenEnc: row.google_refresh_token ?? null,
    blockedAt: isoOrNull(row.blocked_at),
  };
}

export function toPublicProfile(user: UserRecord): Profile {
  const { googleRefreshTokenEnc: _token, blockedAt: _blocked, ...profile } = user;
  void _token;
  void _blocked;
  return profile;
}

export async function getUserById(id: string): Promise<UserRecord | null> {
  const rows = await db()`select * from user_profiles where id = ${id}`;
  return rows[0] ? toUser(rows[0]) : null;
}

export async function findUserByGoogleEmail(email: string): Promise<UserRecord | null> {
  const rows = await db()`select * from user_profiles where google_email = ${email.toLowerCase()}`;
  return rows[0] ? toUser(rows[0]) : null;
}

export async function createProfile(): Promise<UserRecord> {
  const rows = await db()`insert into user_profiles default values returning *`;
  return toUser(rows[0]);
}

export interface ProfilePatch {
  name?: string;
  role?: string;
  email?: string | null;
  theme?: Theme;
  autoBriefing?: boolean;
  timezone?: string;
}

export async function updateProfile(id: string, patch: ProfilePatch): Promise<UserRecord> {
  const hasEmail = patch.email !== undefined;
  const rows = await db()`
    update user_profiles set
      name          = coalesce(${patch.name ?? null}::text, name),
      role          = coalesce(${patch.role ?? null}::text, role),
      email         = case when ${hasEmail}::boolean then ${patch.email ?? null}::text else email end,
      theme         = coalesce(${patch.theme ?? null}::text, theme),
      auto_briefing = coalesce(${patch.autoBriefing ?? null}::boolean, auto_briefing),
      timezone      = coalesce(${patch.timezone ?? null}::text, timezone),
      updated_at    = now()
    where id = ${id}
    returning *`;
  if (!rows[0]) throw new Error("Profile not found");
  return toUser(rows[0]);
}

export interface GoogleConnection {
  googleEmail: string;
  /** Encrypted. Omitted when Google did not return a new refresh token. */
  refreshTokenEnc?: string;
  /** Used to fill in an empty profile name on first connect. */
  displayName?: string;
}

export async function connectGoogle(id: string, conn: GoogleConnection): Promise<UserRecord> {
  const email = conn.googleEmail.toLowerCase();
  const rows = await db()`
    update user_profiles set
      google_email         = ${email},
      google_refresh_token = coalesce(${conn.refreshTokenEnc ?? null}::text, google_refresh_token),
      email                = coalesce(email, ${email}),
      name                 = case when name = '' then ${conn.displayName ?? ""}::text else name end,
      updated_at           = now()
    where id = ${id}
    returning *`;
  return toUser(rows[0]);
}

/** Record that a sync finished, with how many emails it read and how many Gemini tokens it used. */
export async function markSynced(id: string, usage: { scanned: number; tokens: number | null }): Promise<void> {
  await db()`
    update user_profiles set
      last_synced_at    = now(),
      last_sync_scanned = ${usage.scanned},
      last_sync_tokens  = ${usage.tokens}
    where id = ${id}`;
}

/** Pause or restore someone's access. Their data is kept either way. */
export async function setBlocked(id: string, blocked: boolean): Promise<void> {
  await db()`
    update user_profiles set
      blocked_at = case when ${blocked}::boolean then coalesce(blocked_at, now()) else null end,
      updated_at = now()
    where id = ${id}`;
}

/** Delete a profile. Digests, deadlines, to-dos, reminders, notes and rules go with it (ON DELETE CASCADE). */
export async function deleteProfile(id: string): Promise<void> {
  await db()`delete from user_profiles where id = ${id}`;
}
