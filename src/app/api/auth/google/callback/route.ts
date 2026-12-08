import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { encrypt, safeEqual } from "@/server/crypto";
import { emailAllowed } from "@/server/admin";
import { appUrl } from "@/server/env";
import { HttpError } from "@/server/http";
import { exchangeCode, fetchGoogleProfile, GMAIL_SCOPE, OAUTH_STATE_COOKIE } from "@/server/google";
import { loadSettings, logActivity } from "@/server/repo/admin";
import { connectGoogle, findUserByGoogleEmail } from "@/server/repo/profiles";
import { requireUser, setSessionCookie } from "@/server/session";

/** Redirect back to the dashboard. The UI turns `reason` codes into messages. */
function home(status: "connected" | "denied" | "error", reason?: string) {
  const params = new URLSearchParams({ google: status });
  if (reason) params.set("reason", reason);
  return NextResponse.redirect(`${appUrl()}/?${params}`);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const store = await cookies();
  const expectedState = store.get(OAUTH_STATE_COOKIE)?.value;
  store.set(OAUTH_STATE_COOKIE, "", { path: "/api/auth/google", maxAge: 0 }); // single use

  if (searchParams.get("error")) return home("denied");

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!code || !state || !expectedState || !safeEqual(state, expectedState)) return home("error", "state");

  try {
    const tokens = await exchangeCode(code);
    if (!tokens.grantedScopes.includes(GMAIL_SCOPE)) return home("error", "scope");

    const google = await fetchGoogleProfile(tokens.accessToken);
    if (!google.emailVerified) return home("error", "unverified");

    // A Google account already linked to a profile signs back in to that
    // profile (e.g. after clearing cookies); otherwise link it to this session.
    const current = await requireUser();
    const target = (await findUserByGoogleEmail(google.email)) ?? current;

    // A paused person cannot get back in by clearing cookies and connecting the same account.
    if (target.blockedAt) {
      await logActivity({ kind: "connect", userId: target.id, actor: google.email, action: "Connection refused: access paused" });
      return home("error", "blocked");
    }
    if (!emailAllowed(google.email, await loadSettings())) {
      await logActivity({ kind: "connect", actor: google.email, action: "Connection refused: domain not allowed" });
      return home("error", "domain");
    }
    if (!tokens.refreshToken && !target.googleRefreshTokenEnc) return home("error", "no_refresh_token");

    await connectGoogle(target.id, {
      googleEmail: google.email,
      refreshTokenEnc: tokens.refreshToken ? encrypt(tokens.refreshToken) : undefined,
      displayName: google.name,
    });
    if (target.id !== current.id) await setSessionCookie(target.id);
    await logActivity({ kind: "connect", userId: target.id, actor: google.email, action: "Connected Gmail" });

    return home("connected");
  } catch (err) {
    if (err instanceof HttpError && err.code === "blocked") return home("error", "blocked");
    console.error("Google OAuth callback failed:", err);
    return home("error", "failed");
  }
}
