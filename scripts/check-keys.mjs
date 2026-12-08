// Checks the settings in .env.local and prints PASS / FAIL / SKIP for each. It never
// prints a secret. Run with: npm run check:keys
//
// Gemini is checked by looking the model up (free, no tokens used), and Neon with
// `select 1`. Google OAuth and Resend can only be fully tested by using them, so
// they are checked for presence, and the redirect URI to register is printed.

import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";

const env = (name) => (process.env[name] ?? "").trim();
const results = [];
let requiredFailed = false;

function report(status, name, detail, { required = false } = {}) {
  results.push(status);
  if (status === "FAIL" && required) requiredFailed = true;
  console.log(`${status.padEnd(4)}  ${name.padEnd(26)} ${detail}`);
}

/** Shorten an error and make sure no key ends up in the output. */
function safeMessage(err, secrets) {
  let msg = (err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").slice(0, 200);
  for (const secret of secrets.filter(Boolean)) msg = msg.split(secret).join("***");
  return msg;
}

console.log("Signal Inbox: checking .env.local\n");

// ── Required ─────────────────────────────────────────────────────────────
const session = env("SESSION_SECRET");
if (session.length >= 16) report("PASS", "SESSION_SECRET", `set (${session.length} characters)`, { required: true });
else report("FAIL", "SESSION_SECRET", session ? "too short: use at least 16 random characters" : "missing", { required: true });

const dbUrl = env("DATABASE_URL");
if (!dbUrl) {
  report("FAIL", "DATABASE_URL", "missing", { required: true });
} else {
  try {
    await neon(dbUrl)`select 1`;
    report("PASS", "DATABASE_URL", "Neon answered `select 1`", { required: true });
  } catch (err) {
    report("FAIL", "DATABASE_URL", `Neon did not answer: ${safeMessage(err, [dbUrl])}`, { required: true });
  }
}

const geminiKey = env("GEMINI_API_KEY");
const model = env("GEMINI_MODEL") || "gemini-4-hydrogen";
if (!geminiKey) {
  report("FAIL", "GEMINI_API_KEY", "missing", { required: true });
} else {
  try {
    const found = await new GoogleGenAI({ apiKey: geminiKey }).models.get({ model });
    report("PASS", "GEMINI_API_KEY", "accepted by Gemini", { required: true });
    report("PASS", "GEMINI_MODEL", `${found.name ?? model} exists`, { required: true });
  } catch (err) {
    const status = err?.status ? ` (${err.status})` : "";
    report(
      "FAIL",
      "GEMINI_API_KEY / MODEL",
      `Gemini rejected the key or the model "${model}"${status}: ${safeMessage(err, [geminiKey])}`,
      { required: true },
    );
  }
}

// ── Needed to connect Gmail and Calendar ─────────────────────────────────
const appUrl = (env("APP_URL") || "http://localhost:3000").replace(/\/$/, "");
if (env("GOOGLE_CLIENT_ID") && env("GOOGLE_CLIENT_SECRET")) {
  report("PASS", "GOOGLE_CLIENT_ID/SECRET", "set");
  report("SKIP", "Google redirect URI", `register exactly: ${env("GOOGLE_REDIRECT_URI") || `${appUrl}/api/auth/google/callback`}`);
} else {
  report("SKIP", "GOOGLE_CLIENT_ID/SECRET", "not set: Connect Gmail & Calendar will not work until they are");
}

// ── Optional ─────────────────────────────────────────────────────────────
if (env("RESEND_API_KEY")) report("PASS", "RESEND_API_KEY", "set");
else report("SKIP", "RESEND_API_KEY", "not set: the Email digest button will not work");

console.log(
  `\n${results.filter((r) => r === "PASS").length} passed, ${results.filter((r) => r === "FAIL").length} failed, ${results.filter((r) => r === "SKIP").length} skipped.`,
);
// Set the code instead of calling process.exit(): exiting while network handles are still
// closing makes Node on Windows abort with a libuv assertion.
process.exitCode = requiredFailed ? 1 : 0;
