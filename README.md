# Signal Inbox

An email dashboard that shows signal instead of a raw inbox. Gemini triages your last
7 days of mail into buckets (Priority, My Team, HR, Unread, Newsletter, Social,
Promotional, Spam), writes a one-line digest for each, and pulls out work deadlines you
can move to a to-do list or your calendar in one click. A voice bar reads a briefing
aloud and takes spoken or typed commands.

Stack: Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Gemini (`@google/genai`)
· Neon PostgreSQL (`@neondatabase/serverless`) · Google OAuth (Gmail read-only +
Calendar events) · Resend · browser-native Web Speech API.

## Quick start

Requires Node 22 or newer.

```bash
npm install
cp .env.example .env.local      # then fill in the values (see below)
npm run db:migrate              # creates the tables in Neon (safe to re-run)
npm run dev                     # http://localhost:3000
```

Other scripts: `npm run typecheck`, `npm run build`, `npm start`.

## Setup

### 1. Neon

Create a project at [neon.tech](https://neon.tech) and put its connection string in
`DATABASE_URL`. `npm run db:migrate` applies [`db/schema.sql`](db/schema.sql), which is
idempotent.

### 2. Google Cloud (OAuth)

1. Create a project and enable the **Gmail API** and **Google Calendar API**.
2. Configure the OAuth consent screen. Add these scopes: `openid`, `email`, `profile`,
   `gmail.readonly`, `calendar.events`.
3. Create an **OAuth client ID** (type *Web application*). Add the redirect URI
   `http://localhost:3000/api/auth/google/callback` (and your production URL's
   equivalent when you deploy).
4. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

> `gmail.readonly` is a Google *restricted* scope. While the consent screen is in
> **Testing** mode, only the test users you list can sign in (refresh tokens expire after
> 7 days). Serving other people requires Google's app verification.

### 3. Gemini

Create a key in [Google AI Studio](https://aistudio.google.com/apikey) and set
`GEMINI_API_KEY`. The default model is `gemini-4-hydrogen`; set `GEMINI_MODEL` to use a
different one that supports structured output. `GEMINI_THINKING_LEVEL` is `low` by
default; use `none` for models that don't accept a thinking level.

### 4. Resend

Set `RESEND_API_KEY`. Until you verify a domain in Resend, `onboarding@resend.dev` can
only deliver to the email address on your Resend account. Set `RESEND_FROM` once you
have a verified sender.

### 5. Secrets

Set `SESSION_SECRET` to a random string:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

It signs the session cookie and, unless `TOKEN_ENCRYPTION_KEY` is set, derives the key
that encrypts the stored Gmail refresh token. **Rotating `SESSION_SECRET` signs everyone
out and makes stored refresh tokens unreadable** (users would need to reconnect Gmail).
Set a separate `TOKEN_ENCRYPTION_KEY` if you want to rotate sessions without that.

## Deploy to Vercel

1. Push the repo and import it in Vercel (framework preset: Next.js).
2. Add every variable from `.env.example` to the project's environment variables. Set
   `APP_URL` to the production origin (for example `https://signal-inbox.vercel.app`).
3. Add `https://<your-domain>/api/auth/google/callback` as an authorized redirect URI in
   Google Cloud.
4. Run `npm run db:migrate` once against the production database.

`/api/gmail/sync` sets `maxDuration = 60`. Vercel's Hobby plan may cap function
duration below that.

## How it works

| Area | Where | Notes |
| --- | --- | --- |
| Sessions | `src/server/session.ts` | No password login. An HMAC-signed `si_session` cookie holds a profile id. Signing in with Google links to a profile by verified email, so the same profile is restored on another device. |
| OAuth | `src/server/google.ts`, `src/app/api/auth/google/**` | Plain REST. `access_type=offline` + `prompt=consent` to get a refresh token. A single-use `si_oauth_state` cookie guards against CSRF. |
| Gmail sync | `src/server/sync.ts`, `triage.ts` | Fetches **metadata only** (sender, subject, snippet, labels) for `newer_than:7d`, then makes **one** Gemini call. Counts are computed server-side from the per-email classification; Gmail's SPAM label always wins. |
| Deadlines | `src/server/repo/items.ts` | A unique index on `(user, email, title)` plus `on conflict do nothing` means a re-sync never resurrects an item you moved or dismissed. |
| Voice | `src/server/voice.ts`, `src/hooks/useSpeech*.ts` | Gemini parses a command into `ADD_TODO`, `ADD_REMINDER`, `ADD_NOTE`, `SWITCH_THEME` or `READ_BRIEFING`; the server executes it. Speech uses `speechSynthesis` and `SpeechRecognition` with a typed fallback. |
| Briefing | `src/server/briefing.ts` | Composed by Gemini, with a deterministic fallback if the call fails. |
| Digest email | `src/server/digest-email.ts` | Sent through Resend; all content is HTML-escaped. |
| Styling | `src/app/globals.css` | A small set of "clay" tokens and component classes. Themes are CSS variables toggled by a `dark` class on `<html>`. Mint is the brand accent; eight supporting hues (`--rose` … `--stone`) colour each bucket, card header and deadline chip. Put `hue hue-<name>` on an element and `.tile-soft`, `.tile-hue`, `.chip-hue`, `.count-hue` and `.card-wash` inside it pick the colour up. Bucket-to-hue mapping lives in `src/lib/hues.ts`. |

Database tables: `user_profiles`, `category_digests`, `action_items`, `calendar_reminders`,
`quick_notes`.

## Privacy

- Email **subjects, senders and snippets** are sent to the Gemini API for triage. Bodies
  are not fetched. Don't connect a mailbox you aren't comfortable sending to Gemini.
- Stored in Neon: bucket counts and one-line digests, detected deadlines (with the source
  email's id, subject and sender), and your own to-dos, reminders and notes. Email
  snippets and bodies are not stored.
- The Gmail refresh token is encrypted at rest (AES-256-GCM).

## Notes

- **Next.js is pinned to 15.x.** Next 16's native SWC compiler was blocked by Windows
  Application Control on the machine this was built on. You can try upgrading to 16 on
  your own machine.
- **TypeScript is pinned to 5.x** for the same compatibility reason.
- Speech recognition needs a browser that supports `SpeechRecognition` (Chrome, Edge,
  Safari). Elsewhere the mic button is disabled and the text box still works.
- Browsers block audio until the page has had a click or key press, so the automatic
  briefing on open may wait for your first interaction. The app shows a hint when that
  happens.
