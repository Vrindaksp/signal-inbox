import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appUrl } from "@/server/env";
import { HttpError } from "@/server/http";
import { buildAuthUrl, OAUTH_STATE_COOKIE } from "@/server/google";
import { requireUser } from "@/server/session";

/** Start the Google OAuth flow (Gmail read-only + Calendar events). */
export async function GET() {
  try {
    await requireUser(); // make sure a session exists for the callback to attach to
    const state = randomBytes(24).toString("base64url");
    (await cookies()).set(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth/google",
      maxAge: 600,
    });
    return NextResponse.redirect(buildAuthUrl(state));
  } catch (err) {
    if (err instanceof HttpError && err.code === "blocked") return NextResponse.redirect(`${appUrl()}/?google=error&reason=blocked`);
    console.error("Could not start Google OAuth:", err);
    return NextResponse.redirect(`${appUrl()}/?google=error&reason=config`);
  }
}
