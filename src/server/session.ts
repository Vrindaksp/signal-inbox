import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { safeEqual } from "./crypto";
import { requireEnv } from "./env";
import { HttpError } from "./http";
import { createProfile, getUserById, type UserRecord } from "./repo/profiles";

// Sessions are a signed cookie holding the profile id. A new visitor gets an
// anonymous profile straight away; connecting Google ties it to an email so it
// can be recovered from another browser.

const COOKIE = "si_session";
const ONE_YEAR = 60 * 60 * 24 * 365;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(userId: string): string {
  return createHmac("sha256", requireEnv("SESSION_SECRET")).update(`session:${userId}`).digest("base64url");
}

export async function setSessionCookie(userId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, `${userId}.${sign(userId)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR,
  });
}

async function readSessionUserId(): Promise<string | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const dot = raw.lastIndexOf(".");
  if (dot < 0) return null;
  const id = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  return UUID.test(id) && safeEqual(sig, sign(id)) ? id : null;
}

/** The current user, creating an anonymous profile (and cookie) on first visit. */
export async function requireUser(): Promise<UserRecord> {
  const id = await readSessionUserId();
  if (id) {
    const existing = await getUserById(id);
    if (existing?.blockedAt) {
      throw new HttpError(403, "Your access to Signal Inbox has been paused by your administrator.", "blocked");
    }
    if (existing) return existing;
  }
  const created = await createProfile();
  await setSessionCookie(created.id);
  return created;
}
