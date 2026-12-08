# Signal Inbox

An email dashboard that shows signal instead of a raw inbox. Gemini triages your last
3 months of mail into buckets (Priority, My Team, HR, Unread, Newsletter, Social,
Promotional, Spam), writes a one-line digest for each, and pulls out work deadlines you
can move to a to-do list or your calendar in one click. A voice bar reads a briefing
aloud and takes spoken or typed commands, and answers questions about your dashboard
("what's due this week?").

Gemini proposes and plain code decides: counts come from where each email was filed, a
deadline is kept only if its quote really appears in the email, and your own sender rules
override the model.

## What you can do

- **Triage:** eight buckets with live counts and a one-line digest each. Click a sender
  chip under the digest to file that sender somewhere else for good (Gmail's own Spam label
  still wins).
- **Week-old reminders:** unread Priority, My Team and HR emails are watched. From their 5th day
  the "Turning a week old" card says "7 days old in 2 days", then "tomorrow", then "today" in red,
  and keeps a collapsed list of ones already past a week. Each row opens the email in Gmail, adds a
  to-do ("Follow up on: ..."), or hides it. The briefing and the digest email mention them too, and
  Ask can answer "what is about to be a week old?". Days are calendar days in your time zone, worked
  out from when Gmail received the email, so "tomorrow" stays right between syncs. Reading the
  email in Gmail (or hiding it here) ends the reminder after the next sync.
- **Deadlines with proof:** each detected deadline says why it needs you and has a
  "Show source" quote copied from the email. A deadline whose quote is not in the email is
  dropped, and the sync tells you how many.
- **Calendar:** click the calendar button (or press `C`) for a month picker, checklist and a
  daily, weekly or monthly view of your reminders, dated to-dos and detected deadlines. It
  does not show the rest of your Google Calendar (only the daily overview reads it, below). It has its own lavender and lime palette
  (the `.cal` scope in `src/app/globals.css`), the same in both themes.
- **Email templates:** click Templates (or press `T`) for a gallery of 40 ready-made emails in
  8 categories: everyday, meetings, deals and sales, formal announcements, requests and
  approvals, people and HR, customers, and projects. Search or filter, open one, fill in the
  blanks next to a live preview, then copy it or open it as a draft in Gmail or your mail app.
  The wording is fixed text (no AI), nothing you type is saved or sent, and nothing is sent
  until you press Send in your own mail app.
- **Emoji and stickers:** a smiley button beside the text boxes for notes, to-dos, reminders and
  email templates. It opens a panel with searchable emoji (with a Recent row) and 20 stickers such
  as "🔥 URGENT", "✅ DONE" and "🎉 THANK YOU!". A sticker is inserted as plain text, so it
  survives copy, Gmail and Google Calendar. Everything goes in at the cursor (or over the selected
  text) and never past a box's length limit. In a template, the button writes into whichever blank
  you used last.
- **Daily voice overview:** the first time each day someone opens the dashboard (admins too), a
  glowing voice orb opens and speaks the day: how many priority emails and from whom, deadlines,
  what is on the calendar in the next day and a half with times, and the open to-dos by name. It
  shows the same facts as tiles and a transcript. `B` or the Briefing button reopens it; Escape
  closes it and stops the voice. It can be turned off in the profile ("Daily voice overview").
  For this, the title and time of each event on the primary Google Calendar (next 36 hours)
  go to Gemini; never descriptions, guests, locations or links. If the calendar cannot be read
  within 6 seconds, the overview says nothing about the schedule. "Once a day" is per browser.
- **Welcome tour:** the first time someone opens the dashboard in a browser, a 55-second animated
  walkthrough plays (inbox sorting, deadlines with proof, week-old warnings, voice, templates and
  stickers, the calendar, privacy). It is drawn in the page rather than played from a video file,
  so it matches the theme, loads nothing extra and shows only made-up example mail. Pause, step
  with the arrow keys, skip, or turn on narration (off by default). It is remembered per browser
  (`si-tour-seen` in localStorage); the play button in the banner and the one in "How it works"
  replay it. With reduced motion on, nothing moves and you step through it yourself.
- **Today's pulse:** one plain-code sentence in the banner (no AI) on how busy things are,
  with four coloured stat tiles under it (priority, unread, deadlines, open to-dos).
- **Inbox mix:** a bar chart of how the last sync split your inbox, one pill-shaped bar per
  bucket in that bucket's colour. The heights are the counts the buckets already show; pressing
  a bar opens that bucket.
- **Ask:** "what's due this week?", "who emailed me?". Answered from a snapshot of the
  dashboard only; asking never changes anything.
- **Admin console:** people named in `ADMIN_EMAILS` get an Admin console button in the sidebar
  (`/admin`). It lists everyone who has connected Gmail with their last sync and 30-day usage
  (syncs, emails looked at, Gemini tokens); lets an admin pause or restore a person, or remove one
  (deletes everything stored about them and revokes their Gmail grant at Google); sets which email
  domains may connect and a per-person 30-day token allowance; and keeps an activity log of
  sign-ins, syncs and admin actions. An admin never sees anyone's email, digests, deadlines,
  to-dos, reminders or notes.
- **Keyboard:** `1`-`8` open a bucket, `B` plays the briefing, `C` opens the calendar, `T`
  opens the email templates, `?` opens the How it works panel (what Gemini does, what code does, what leaves your computer,
  what it can miss).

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

Other scripts: `npm run typecheck`, `npm run build`, `npm start`, and
`npm run check:keys`, which tells you in a few seconds which of the Gemini key, database and
session secret are set and working (it never prints a secret). `GET /api/health` reports the
same for a running server.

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

### 6. Admins (optional)

Set `ADMIN_EMAILS` to a comma-separated list of Google addresses, for example
`ADMIN_EMAILS=ada@acme.com,sam@acme.com`. A person is an admin only after they connect that
Google account (Google has verified the address), and the list lives on the server, so nobody
can promote themselves from the browser. Leave it empty and there are no admins. Run
`npm run db:migrate` once after upgrading: it adds the `blocked_at` column and the
`org_settings` and `activity_log` tables. Until you do, sign-in and syncing keep working with no
rules, and the admin page says the migration is missing.

To let people review the console without being able to change anything, list them in
`ADMIN_VIEWER_EMAILS` (same format). They get an "Admin console (view only)" button and see the
same page with no Pause, Remove or Save buttons; the server refuses those changes from them too
(every write route still needs a full admin). They see what admins see there: the names and
usage of everyone who has connected, with other people's addresses partly hidden
(`v•••@acme.com`), never any email content. Someone on both lists is a full admin. Set
`ADMIN_VIEWER_EMAILS=*` to let anyone with the link look at the console in this view-only mode,
for example while you collect feedback, without connecting Google first. Visitors who have not
connected also see names shortened ("Vrinda G."). It does not exempt anyone from the domain rule.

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
| Gmail sync | `src/server/sync.ts`, `triage.ts` | Fetches **metadata only** (sender, subject, snippet, labels) for the newest 90 inbox and spam messages from `newer_than:90d`, plus up to 60 unread inbox messages from the same window (so an old unread email is not crowded out by newer ones), then makes **one** Gemini call. The limits are `MAIL_WINDOW_DAYS`, `MAIL_NEWEST` and `MAIL_UNREAD` in `src/server/google.ts`. Relative dates in an email ("by Friday") are resolved from that email's own date, and a deadline that lapsed more than a week ago (or an undated ask in an email over two weeks old) is dropped. Counts are computed server-side from the per-email classification. Order of authority: Gmail's SPAM label, then your sender rule, then Gemini, then a label fallback. The browser's timezone is sent with each sync so deadline times resolve in the right zone. |
| Week-old reminders | `src/lib/aging.ts`, `src/server/repo/watched.ts`, `src/components/AgingCard.tsx` | After triage, unread mail filed in Priority, My Team or HR is saved to `watched_emails` (subject, sender, Gmail's receive time; at most 80, oldest first) and the table is replaced on every sync. `aging.ts` is pure: `ageInDays` counts calendar days in the person's time zone, and `agingState` returns "soon" (5th and 6th day), "today" (7th) or "over". `HEADS_UP_DAYS` and `WATCH_BUCKETS` change how early it warns and which buckets count. |
| Evidence | `src/server/evidence.ts` | Gemini must quote the phrase that justifies a deadline. Code checks the quote appears in the email's subject or preview and drops the deadline if not. If an email gives a date but no time of day, code sets 17:00 local. |
| Deadlines | `src/server/repo/items.ts` | Per scanned email: if you already acted on it, nothing new is stored; otherwise new deadlines update the undecided ones in place (ids and the "on calendar" flag survive), because Gemini rewords titles between syncs. |
| Sender rules | `src/server/repo/rules.ts`, `src/app/api/sender-rules` | "Always file this sender in X", applied by code after Gemini triages. Saving one re-runs the sync. |
| Ask | `src/server/ask.ts` | Builds a snapshot of the dashboard and has Gemini phrase an answer using only that. Read-only. |
| Calendar | `src/components/CalendarView.tsx`, `src/lib/calendar.ts` | Pure date logic in the timezone saved on your profile; overlapping items sit side by side. |
| Emoji and stickers | `src/lib/emoji.ts`, `src/hooks/useTextInsert.ts`, `src/components/EmojiPicker.tsx` | `emoji.ts` is data plus three pure helpers (`searchEmoji`, `spliceAtSelection`, `pushRecent`); a sticker is text that ends in a space, which the splice spaces neatly against the words around it. `EmojiPicker` knows nothing about any text box: it hands the text to `onInsert`, which returns false when the box is full. The panel renders in a portal and Escape closes only the panel, so it works inside the templates dialog. Recent emoji are kept in localStorage (`si-emoji-recent`). |
| Welcome tour | `src/lib/tour.ts`, `src/components/WelcomeTour.tsx`, `src/components/TourScenes.tsx` | `tour.ts` holds the seven scenes (caption, narration, length) and the one rule for when it opens by itself. Each scene is a small made-up picture built from the app's own classes and moved by CSS animations that start after a per-element delay; the progress bar is a CSS animation whose end advances the scene, and pausing pauses every animation. `prefers-reduced-motion` switches the animations off and turns the tour into a step-through. |
| Email templates | `src/lib/templates.ts`, `src/components/TemplatesView.tsx` | The catalog is plain data: each template has a subject and body with `{{key}}` blanks and a list of fields. Two pure functions fill them (a blank left empty shows as `[Label]`, and a name used in three places counts as one blank) and `composeLinks` builds the Gmail and `mailto:` draft links. Your name and role come from your profile. To add a template, add an entry to `TEMPLATES`; every `{{key}}` must be a field or one of `name`, `role`, `signature`. |
| Admin | `src/server/admin.ts`, `src/server/admin-access.ts`, `src/server/repo/admin.ts`, `src/app/api/admin/**`, `src/components/AdminConsole.tsx` | Admin rights come from `ADMIN_EMAILS` (matched against the verified Google email), never from the database; `ADMIN_VIEWER_EMAILS` gives read-only access (`requireAdminViewer` on the overview route, `requireAdmin` on every change). A paused person gets a 403 `blocked` from every API route (`requireUser`) and cannot reconnect the same Google account with fresh cookies. The domain rule is checked when someone connects and again before every sync; admins always pass. The token allowance sums the Gemini tokens that sync used in the last 30 days (the `activity_log` table) and stops further syncs at the limit; it does not count briefings or voice commands. |
| Voice | `src/server/voice.ts`, `src/hooks/useSpeech*.ts` | Gemini parses a command into `ADD_TODO`, `ADD_REMINDER`, `ADD_NOTE`, `SWITCH_THEME`, `READ_BRIEFING` or `ASK`; the server executes it. Speech uses `speechSynthesis` and `SpeechRecognition` with a typed fallback. |
| Daily overview | `src/server/briefing.ts`, `src/lib/overview.ts`, `src/components/OverviewOrb.tsx`, `listCalendarEvents` in `src/server/google.ts` | The facts (counts, `priorityFrom`, `todoTitles`, `schedule`) are counted in code and phrased by Gemini, with a deterministic fallback if the call fails. The calendar is read alongside the dashboard; cancelled, working-location and events that mirror the app's own reminders are dropped. `schedule.state` is `events`, `clear` or `unavailable`, and `unavailable` is never spoken as a free day. `overview.ts` holds the once-a-day rule (`si-overview-day` in localStorage) and the spoken times. |
| Digest email | `src/server/digest-email.ts` | Sent through Resend; all content is HTML-escaped. |
| Styling | `src/app/globals.css` | A small set of "clay" tokens and component classes. The palette was sampled from a reference dashboard picture: steel-blue canvas and cards, navy sidebar and banner (the `navy` scope), a teal accent, and ten chart colours (`--cobalt` … `--steel`, `--mist`, `--lagoon`), sampled from the picture's stat tiles, icon tiles and chart bars, that colour each bucket, card, stat tile and chart bar. A card tinted with `.card-wash` takes less colour for the darker hues (`:root:not(.dark) .hue-*` in the file), and less again on Navy; the strengths were chosen so body and secondary text stay at 4.5:1 or better. Themes are CSS variables toggled by a `dark` class on `<html>` (Steel by day, Navy by night; Navy is derived from the picture's navy, not sampled). Put `hue hue-<name>` on an element and `.tile-soft`, `.tile-hue`, `.chip-hue`, `.count-hue` and `.card-wash` inside it pick the colour up. Bucket-to-hue mapping lives in `src/lib/hues.ts`. |
| Fonts | `src/app/layout.tsx` | Nunito Sans for text and DM Sans for headings and numerals, self-hosted through `@fontsource-variable` (no network call at build or run time). They are the closest open match to the reference picture's lettering, which is not a published typeface. |

Database tables: `user_profiles`, `category_digests`, `action_items`, `calendar_reminders`,
`quick_notes`, `sender_rules`, `org_settings`, `activity_log`, `watched_emails`. `npm run db:migrate` is safe to
re-run on an existing database; it adds the newer columns and tables without touching your data.

## Privacy

- Email **subjects, senders and snippets** are sent to the Gemini API for triage. Bodies
  are not fetched. Don't connect a mailbox you aren't comfortable sending to Gemini.
- Stored in Neon: bucket counts, one-line digests and each bucket's top sender names, detected
  deadlines (with the source email's id, subject, sender and the one quoted phrase), your
  sender rules, and your own to-dos, reminders and notes. Email snippets and bodies are not
  stored. Only the last sync's size (emails read, Gemini tokens used) is kept.
- The activity log (shown only to admins) holds counts and addresses: who connected, when each
  sync ran, how many emails it looked at and how many Gemini tokens it used, and what each admin
  did. It never holds email content. Removing a person deletes their sync and sign-in rows.
- Unread Priority, My Team and HR emails are kept by subject and sender (never the preview or
  body) so they can be flagged before they are a week old. The list is replaced on every sync.
- Questions you ask are answered from a snapshot of the dashboard (digests, deadlines, to-dos,
  reminders, notes, and the list of unread mail about to be a week old), not from your mail.
- The Gmail refresh token is encrypted at rest (AES-256-GCM).

## Notes

- **Next.js is pinned to 15.x.** Next 16's native SWC compiler was blocked by Windows
  Application Control on the machine this was built on. You can try upgrading to 16 on
  your own machine.
- **TypeScript is pinned to 5.x** for the same compatibility reason.
- Only the newest 90 emails from the last 3 months, plus up to 60 unread ones from the same
  window, are triaged, from sender, subject and a short preview. A very busy inbox can reach back
  less than 3 months, and an unread email that is not in the inbox (archived) is not watched. A date buried deep in a long message can be missed, and Gemini can file
  something in the wrong bucket (that is what sender chips are for).
- Gmail, Google sign-in, Resend and Neon were exercised against local stand-ins (105 API
  checks). Gemini was exercised for real. Do a first run with your own Google account before
  relying on it.
- Speech recognition needs a browser that supports `SpeechRecognition` (Chrome, Edge,
  Safari). Elsewhere the mic button is disabled and the text box still works.
- Browsers block audio until the page has had a click or key press, so the automatic
  briefing on open may wait for your first interaction. The app shows a hint when that
  happens.
