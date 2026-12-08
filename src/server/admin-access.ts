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
 * View-only reviewers from ADMIN_VIEWER_EMAILS: they can open the admin console and see what an
 * admin sees there (with other people's addresses masked), but every change (pause, remove,
 * access rules) is refused by the server. Someone on both lists is a full admin.
 * "*" means everyone who has connected a Google account, for demos and feedback rounds.
 */
export function viewerEmails(): string[] {
  const admins = adminEmails();
  return parseList("ADMIN_VIEWER_EMAILS").filter((e) => !admins.includes(e));
}

/** True when ADMIN_VIEWER_EMAILS is "*": every signed-in person may view the console. */
export function everyoneCanView(): boolean {
  return viewerEmails().includes("*");
}

/** Named on the viewer list (not through "*"). Only these are exempt from the domain rule. */
export function isListedViewerEmail(email: string | null | undefined): boolean {
  return Boolean(email) && viewerEmails().includes(email!.toLowerCase());
}

export function isViewerEmail(email: string | null | undefined): boolean {
  return Boolean(email) && !isAdminEmail(email) && (everyoneCanView() || isListedViewerEmail(email));
}

/** "vic@acme.com" → "v•••@acme.com", so reviewers see the shape of the data but not addresses. */
export function maskEmail(text: string): string {
  return text.replace(/([A-Za-z0-9])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, "$1•••@$2");
}
