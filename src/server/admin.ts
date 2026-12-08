import type { AdminOverview, AdminSettings } from "@/lib/types";
import {
  adminEmails,
  everyoneCanView,
  isAdminEmail,
  isListedViewerEmail,
  maskEmail,
  viewerEmails,
} from "./admin-access";
import { decrypt } from "./crypto";
import { revokeToken } from "./google";
import { HttpError } from "./http";
import {
  assertAdminSchema,
  countVisitors,
  deleteUsageRows,
  listPeople,
  loadSettings,
  logActivity,
  recentActivity,
  saveSettings,
  tokensUsed30d,
  usageTotals30d,
} from "./repo/admin";
import { deleteProfile, getUserById, setBlocked, type UserRecord } from "./repo/profiles";
import { requireUser } from "./session";

// Rules for who may use the app, plus everything the admin page does. An admin sees who is
// connected and how much they use it. Nothing here reads anyone's email, digests, deadlines,
// to-dos, reminders or notes.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The signed-in person, if they are an admin. */
export async function requireAdmin(): Promise<UserRecord> {
  const user = await requireUser();
  if (!user.isAdmin) throw new HttpError(403, "Only admins can open this page.", "not_admin");
  return user;
}

/** The signed-in person, if they may look at the admin console: an admin or a view-only reviewer. */
export async function requireAdminViewer(): Promise<UserRecord> {
  const user = await requireUser();
  // With ADMIN_VIEWER_EMAILS=* this includes visitors who never connected Google (see loadOverview's masking).
  if (!user.canViewAdmin) throw new HttpError(403, "Only admins can open this page.", "not_admin");
  return user;
}

/**
 * Admins and named reviewers always pass, so a domain rule can never lock out the people who
 * manage or review it. "Everyone can view" (ADMIN_VIEWER_EMAILS=*) does not open the domain rule.
 */
export function emailAllowed(email: string, settings: AdminSettings): boolean {
  if (isAdminEmail(email) || isListedViewerEmail(email)) return true;
  if (settings.allowedDomains.length === 0) return true;
  return settings.allowedDomains.includes(email.toLowerCase().split("@")[1] ?? "");
}

const tokensText = (n: number) => n.toLocaleString("en-US");

/** Run before every sync: still on an allowed domain, and inside the 30-day AI allowance. */
export async function assertSyncAllowed(user: UserRecord): Promise<void> {
  const settings = await loadSettings();
  if (user.googleEmail && !emailAllowed(user.googleEmail, settings)) {
    throw new HttpError(403, "Your organisation does not allow this Google account. Ask your admin.", "domain");
  }
  if (settings.monthlyTokenLimit != null) {
    const used = await tokensUsed30d(user.id);
    if (used >= settings.monthlyTokenLimit) {
      throw new HttpError(
        429,
        `You have used your AI allowance for the last 30 days (${tokensText(used)} of ${tokensText(
          settings.monthlyTokenLimit,
        )} tokens). Ask your admin to raise it, or try again as older syncs age out.`,
        "limit",
      );
    }
  }
}

export async function loadOverview(viewer: UserRecord): Promise<AdminOverview> {
  try {
    await assertAdminSchema();
  } catch {
    throw new HttpError(
      503,
      "The admin tables are missing from the database. Run npm run db:migrate once, then reload.",
      "needs_migration",
    );
  }
  const [people, visitors, usage, settings, activity] = await Promise.all([
    // The Viewer tag marks people named on the list; with "*" it would be on everyone and say nothing.
    listPeople(viewer.id, isAdminEmail, isListedViewerEmail),
    countVisitors(),
    usageTotals30d(),
    loadSettings(),
    recentActivity(100),
  ]);
  const now = Date.now();
  const readOnly = !viewer.isAdmin;
  // Reviewers see who is using the app and how much, but not other people's addresses. Visitors who
  // never connected Google (only possible with ADMIN_VIEWER_EMAILS=*) also see names shortened.
  const own = (viewer.googleEmail ?? "").toLowerCase();
  const anonymous = !viewer.googleEmail;
  const shortName = (name: string) => {
    if (!anonymous) return name;
    const [first, ...rest] = name.trim().split(/\s+/);
    return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : (first ?? "");
  };
  const hide = (text: string) => (readOnly ? maskEmail(text) : text);
  const hideAddress = (email: string) => (readOnly && email.toLowerCase() !== own ? maskEmail(email) : email);
  const hideActor = (actor: string) => (actor === own && !anonymous ? actor : actor.includes("@") ? hide(actor) : shortName(actor));
  return {
    admins: adminEmails().map(hideAddress),
    viewers: everyoneCanView() ? ["everyone"] : viewerEmails().map(hideAddress),
    readOnly,
    totals: {
      people: people.length,
      activeThisWeek: people.filter((p) => p.lastSyncedAt && now - Date.parse(p.lastSyncedAt) < WEEK_MS).length,
      paused: people.filter((p) => p.blocked).length,
      visitors,
      syncs30d: usage.syncs,
      emailsRead30d: usage.emails,
      tokens30d: usage.tokens,
    },
    people: readOnly ? people.map((p) => ({ ...p, name: shortName(p.name), email: hideAddress(p.email) })) : people,
    settings,
    activity: readOnly
      ? activity.map((a) => ({ ...a, actor: hideActor(a.actor), subject: hide(a.subject) }))
      : activity,
  };
}

type Target = UserRecord & { googleEmail: string };

async function targetPerson(admin: UserRecord, id: string): Promise<Target> {
  const target = await getUserById(id);
  if (!target || !target.googleEmail) throw new HttpError(404, "That person was not found.", "not_found");
  if (target.id === admin.id) throw new HttpError(400, "You cannot do that to your own account.", "self");
  if (target.isAdmin) {
    throw new HttpError(400, "Admins are set by ADMIN_EMAILS on the server. Remove them there first.", "is_admin");
  }
  return target as Target;
}

const who = (admin: UserRecord) => admin.googleEmail ?? admin.name;

export async function setPersonPaused(admin: UserRecord, id: string, paused: boolean): Promise<void> {
  const target = await targetPerson(admin, id);
  await setBlocked(target.id, paused);
  await logActivity({
    kind: "admin",
    userId: admin.id,
    actor: who(admin),
    action: paused ? "Paused access" : "Restored access",
    subject: target.googleEmail,
  });
}

/** Delete a person and everything stored about them, and withdraw the Gmail grant at Google. */
export async function removePerson(admin: UserRecord, id: string): Promise<{ revoked: boolean }> {
  const target = await targetPerson(admin, id);
  let revoked = false;
  if (target.googleRefreshTokenEnc) {
    try {
      revoked = await revokeToken(decrypt(target.googleRefreshTokenEnc));
    } catch {
      revoked = false; // an unreadable token cannot be revoked; the person is removed regardless
    }
  }
  await deleteUsageRows(target.id);
  await deleteProfile(target.id);
  await logActivity({
    kind: "admin",
    userId: admin.id,
    actor: who(admin),
    action: revoked ? "Removed person and revoked Gmail access" : "Removed person",
    subject: target.googleEmail,
  });
  return { revoked };
}

export async function updateSettings(admin: UserRecord, next: AdminSettings): Promise<AdminSettings> {
  const before = await loadSettings();
  await saveSettings(next);
  const changes: string[] = [];
  if (before.allowedDomains.join(",") !== next.allowedDomains.join(",")) {
    changes.push(next.allowedDomains.length ? `domains: ${next.allowedDomains.join(", ")}` : "domains: anyone");
  }
  if (before.monthlyTokenLimit !== next.monthlyTokenLimit) {
    changes.push(
      next.monthlyTokenLimit == null ? "token limit: none" : `token limit: ${tokensText(next.monthlyTokenLimit)}`,
    );
  }
  if (changes.length) {
    await logActivity({
      kind: "admin",
      userId: admin.id,
      actor: who(admin),
      action: "Changed access rules",
      subject: changes.join("; "),
    });
  }
  return next;
}
