import { optionalEnv } from "./env";

// Admins are named on the server, not in the database: nobody can promote themselves from the
// browser, and losing the database never hands out admin rights. A person is an admin only
// when the Google account they connected (and Google verified) is on this list.

/** Lower-cased addresses from ADMIN_EMAILS (comma, space or semicolon separated). */
export function adminEmails(): string[] {
  return (optionalEnv("ADMIN_EMAILS") ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails().includes(email!.toLowerCase());
}
