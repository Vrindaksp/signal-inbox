import { db } from "@/server/db";
import { optionalEnv } from "@/server/env";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

/**
 * Is this deployment set up? Reports which settings are present and whether the
 * database answers. It never returns a secret, and never calls Gemini (that costs
 * tokens): run `npm run check:keys` for a live Gemini check.
 */
export const GET = handle(async () => {
  let database = false;
  try {
    await db()`select 1`;
    database = true;
  } catch {
    /* reported as false below */
  }

  const has = (name: string) => Boolean(optionalEnv(name));
  const configured = {
    session: (optionalEnv("SESSION_SECRET")?.length ?? 0) >= 16,
    database: has("DATABASE_URL"),
    gemini: has("GEMINI_API_KEY"),
    google: has("GOOGLE_CLIENT_ID") && has("GOOGLE_CLIENT_SECRET"),
    resend: has("RESEND_API_KEY"),
  };
  const required = configured.session && configured.database && configured.gemini && database;
  return json(
    { ok: required, database, configured, model: optionalEnv("GEMINI_MODEL") ?? "gemini-4-hydrogen" },
    { status: required ? 200 : 503 },
  );
});
