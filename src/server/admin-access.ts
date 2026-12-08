import { optionalEnv } from "./env";

// Admins are named on the server, not in the database: nobody can promote themselves from the
// browser, and losing the database never hands out admin rights. A person is an admin only
// when the Google account they connected (and Google verified) is on this list.

const parseList = (name: string): string[] =>
  (optionalEnv(name) ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** Lower-cased addresses from ADMIN_EMAILS (comma, space or semicolon separated). */
export function adminEmails(): string[] {
  return parseList("ADMIN_EMAILS");
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails().includes(email!.toLowerCase());
}

/**
 * View-only reviewers from ADMIN_VIEWER_EMAILS: they can open the admin console and see
 * everything an admin sees there, but every change (pause, remove, access rules) is refused
 * by the server. Someone on both lists is a full admin.
 */
export function viewerEmails(): string[] {
  const admins = adminEmails();
  return parseList("ADMIN_VIEWER_EMAILS").filter((e) => !admins.includes(e));
}

export function isViewerEmail(email: string | null | undefined): boolean {
  return Boolean(email) && viewerEmails().includes(email!.toLowerCase());
}
