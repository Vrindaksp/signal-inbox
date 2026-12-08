import { appUrl, optionalEnv, requireEnv } from "./env";
import { HttpError } from "./http";

// Google OAuth, Gmail and Calendar over plain REST: no heavy SDK needed for the
// handful of calls this app makes.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";
const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";
const CALENDAR_API = "https://www.googleapis.com/calendar/v3/calendars/primary";

/** Cookie holding the OAuth `state` between the redirect out and the callback. */
export const OAUTH_STATE_COOKIE = "si_oauth_state";

export const GMAIL_SCOPE ="https://www.googleapis.com/auth/gmail.readonly";
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const SCOPES = ["openid", "email", "profile", GMAIL_SCOPE, CALENDAR_SCOPE];

export function redirectUri(): string {
  return optionalEnv("GOOGLE_REDIRECT_URI") ?? `${appUrl()}/api/auth/google/callback`;
}

export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: requireEnv("GOOGLE_CLIENT_ID"),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline", // ask for a refresh token...
    prompt: "consent", // ...every time, even on reconnect
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  scope?: string;
}

async function tokenRequest(extra: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requireEnv("GOOGLE_CLIENT_ID"),
      client_secret: requireEnv("GOOGLE_CLIENT_SECRET"),
      ...extra,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as TokenResponse & { error?: string; error_description?: string };
  if (!res.ok) {
    if (data.error === "invalid_grant") {
      throw new HttpError(401, "Google access expired or was revoked. Reconnect Gmail & Calendar.", "google_reauth");
    }
    throw new HttpError(502, `Google token request failed: ${data.error_description ?? data.error ?? res.status}`);
  }
  return data;
}

export async function exchangeCode(code: string) {
  const data = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri() });
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    grantedScopes: (data.scope ?? "").split(" "),
  };
}

/** Trade a stored refresh token for a short-lived access token. */
export async function getAccessToken(refreshToken: string): Promise<string> {
  const data = await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken });
  return data.access_token;
}

/** Withdraw a grant at Google, so the app can no longer read that mailbox. Returns false if Google refused. */
export async function revokeToken(token: string): Promise<boolean> {
  try {
    const res = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchGoogleProfile(accessToken: string) {
  const res = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new HttpError(502, "Could not read your Google profile.");
  const data = (await res.json()) as { email?: string; email_verified?: boolean; name?: string };
  if (!data.email) throw new HttpError(502, "Google did not return an email address.");
  return { email: data.email, emailVerified: data.email_verified === true, name: data.name ?? "" };
}

// ── Gmail ────────────────────────────────────────────────────────────────

export interface GmailMessage {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date: string | null;
  labels: string[];
  unread: boolean;
}

interface GmailApiMessage {
  id: string;
  labelIds?: string[];
  snippet?: string;
  payload?: { headers?: { name: string; value: string }[] };
}

async function googleGet<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  if (res.ok) return (await res.json()) as T;

  const reauth = () => new HttpError(401, "Google denied access. Reconnect Gmail & Calendar.", "google_reauth");
  if (res.status === 401) throw reauth();
  if (res.status === 403) {
    // 403 is also how Gmail reports rate limits, so only ask to reconnect for permission problems.
    const body = (await res.json().catch(() => null)) as {
      error?: { status?: string; errors?: { reason?: string }[] };
    } | null;
    const reason = body?.error?.errors?.[0]?.reason ?? body?.error?.status ?? "";
    if (/insufficient|permission|scope/i.test(reason)) throw reauth();
    throw new HttpError(503, "Gmail is limiting requests right now. Try again in a minute.", "google_rate_limit");
  }
  throw new HttpError(502, `Gmail request failed (${res.status}).`);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Gmail snippets arrive HTML-escaped. */
function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function toMessage(m: GmailApiMessage): GmailMessage {
  const header = (name: string) =>
    m.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
  const labels = m.labelIds ?? [];
  const sent = new Date(header("Date"));
  return {
    id: m.id,
    from: header("From").slice(0, 160),
    subject: header("Subject").slice(0, 200) || "(no subject)",
    snippet: decodeEntities(m.snippet ?? "").slice(0, 280),
    date: Number.isNaN(sent.getTime()) ? null : sent.toISOString(),
    labels,
    unread: labels.includes("UNREAD"),
  };
}

/**
 * Recent inbox + spam messages, metadata only (headers and Gmail's snippet).
 * Full message bodies are never fetched.
 */
export async function listRecentMessages(
  accessToken: string,
  opts: { maxResults?: number; days?: number } = {},
): Promise<GmailMessage[]> {
  const { maxResults = 40, days = 7 } = opts;
  const list = await googleGet<{ messages?: { id: string }[] }>(
    `${GMAIL_API}/messages?${new URLSearchParams({
      q: `newer_than:${days}d (in:inbox OR in:spam)`,
      maxResults: String(maxResults),
      includeSpamTrash: "true",
    })}`,
    accessToken,
  );
  const ids = (list.messages ?? []).map((m) => m.id);

  const messages: GmailMessage[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = await Promise.all(
      ids.slice(i, i + 10).map((id) => {
        const params = new URLSearchParams({ format: "metadata" });
        for (const h of ["From", "Subject", "Date"]) params.append("metadataHeaders", h);
        return googleGet<GmailApiMessage>(`${GMAIL_API}/messages/${id}?${params}`, accessToken);
      }),
    );
    messages.push(...batch.map(toMessage));
  }
  return messages;
}

// ── Calendar ─────────────────────────────────────────────────────────────

/** Create a 30-minute event with a popup reminder. Returns the Google event id. */
export async function createCalendarEvent(
  accessToken: string,
  event: { title: string; start: Date; timeZone: string; description?: string },
): Promise<string> {
  const end = new Date(event.start.getTime() + 30 * 60_000);
  const res = await fetch(`${CALENDAR_API}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: event.title,
      description: event.description,
      start: { dateTime: event.start.toISOString(), timeZone: event.timeZone },
      end: { dateTime: end.toISOString(), timeZone: event.timeZone },
      reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 10 }] },
    }),
  });
  if (!res.ok) {
    const detail = res.status === 403 ? " (Calendar permission not granted)" : "";
    throw new HttpError(502, `Google Calendar rejected the event${detail}.`);
  }
  return ((await res.json()) as { id: string }).id;
}
