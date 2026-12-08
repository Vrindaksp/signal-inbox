-- Signal Inbox schema. Safe to run repeatedly (idempotent).
-- Run with: npm run db:migrate

-- New columns and tables are added with ALTER ... IF NOT EXISTS at the bottom, so
-- upgrading an existing database is the same command as creating a new one.

CREATE TABLE IF NOT EXISTS user_profiles (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text        NOT NULL DEFAULT '',
  role                 text        NOT NULL DEFAULT '',
  email                text,                                   -- where digest emails are sent
  theme                text        NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  auto_briefing        boolean     NOT NULL DEFAULT true,
  timezone             text        NOT NULL DEFAULT 'UTC',
  google_email         text UNIQUE,
  google_refresh_token text,                                   -- AES-256-GCM encrypted
  last_synced_at       timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

-- One row per bucket per user: how many emails, plus a one-line AI digest.
CREATE TABLE IF NOT EXISTS category_digests (
  user_id    uuid        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  bucket     text        NOT NULL CHECK (bucket IN
               ('priority', 'team', 'hr', 'unread', 'newsletter', 'social', 'promotional', 'spam')),
  count      integer     NOT NULL DEFAULT 0,
  digest     text        NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, bucket)
);

-- Work deadlines detected in email ('detected') and the to-do list ('todo' / 'done').
CREATE TABLE IF NOT EXISTS action_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  title           text        NOT NULL,
  status          text        NOT NULL DEFAULT 'todo' CHECK (status IN ('detected', 'todo', 'done', 'dismissed')),
  due_at          timestamptz,
  due_text        text,
  source_email_id text,
  source_subject  text,
  source_from     text,
  on_calendar     boolean     NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- Re-syncing must not resurrect deadlines the user already moved or dismissed.
CREATE UNIQUE INDEX IF NOT EXISTS action_items_email_title_uq
  ON action_items (user_id, source_email_id, lower(title))
  WHERE source_email_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS action_items_user_status_idx ON action_items (user_id, status);

CREATE TABLE IF NOT EXISTS calendar_reminders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  title           text        NOT NULL,
  remind_at       timestamptz NOT NULL,
  google_event_id text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS calendar_reminders_user_time_idx ON calendar_reminders (user_id, remind_at);

CREATE TABLE IF NOT EXISTS quick_notes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  content    text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quick_notes_user_idx ON quick_notes (user_id, created_at DESC);

-- ── Layer two: evidence, sender rules, usage ─────────────────────────────

-- Why a deadline was flagged, and the phrase copied from the email that proves it.
ALTER TABLE action_items ADD COLUMN IF NOT EXISTS why      text;
ALTER TABLE action_items ADD COLUMN IF NOT EXISTS evidence text;

-- The biggest senders in each bucket, as [{sender, name, count}], so they can be re-filed.
ALTER TABLE category_digests ADD COLUMN IF NOT EXISTS senders jsonb NOT NULL DEFAULT '[]'::jsonb;

-- What the last sync looked at and how many Gemini tokens it used.
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS last_sync_scanned integer;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS last_sync_tokens  integer;

-- "Always file mail from this sender here." Applied by code after Gemini triages.
CREATE TABLE IF NOT EXISTS sender_rules (
  user_id    uuid        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  sender     text        NOT NULL,                                -- lower-cased email address
  bucket     text        NOT NULL CHECK (bucket IN
               ('priority', 'team', 'hr', 'newsletter', 'social', 'promotional', 'spam')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sender)
);

-- ── Layer three: admin ───────────────────────────────────────────────────

-- A paused person keeps their data but cannot use the app or reconnect Gmail.
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS blocked_at timestamptz;

-- One row of organisation-wide rules, edited from the admin page.
CREATE TABLE IF NOT EXISTS org_settings (
  id                  boolean     PRIMARY KEY DEFAULT true CHECK (id),
  allowed_domains     text        NOT NULL DEFAULT '',          -- comma-separated, lower-case; empty = anyone
  monthly_token_limit integer,                                  -- Gemini tokens per person per 30 days; NULL = no limit
  updated_at          timestamptz NOT NULL DEFAULT now()
);
INSERT INTO org_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

-- Who did what, and how much each sync used. Holds counts and addresses, never email content.
CREATE TABLE IF NOT EXISTS activity_log (
  id      bigserial   PRIMARY KEY,
  at      timestamptz NOT NULL DEFAULT now(),
  kind    text        NOT NULL CHECK (kind IN ('sync', 'connect', 'admin')),
  user_id uuid        REFERENCES user_profiles(id) ON DELETE SET NULL,
  actor   text        NOT NULL DEFAULT '',                       -- the person's (or admin's) Google email
  action  text        NOT NULL,
  subject text        NOT NULL DEFAULT '',                       -- who an admin action was about
  scanned integer,
  tokens  integer
);
CREATE INDEX IF NOT EXISTS activity_log_at_idx   ON activity_log (at DESC);
CREATE INDEX IF NOT EXISTS activity_log_user_idx ON activity_log (user_id, kind, at DESC);

-- ── Layer four: mail that is about to be a week old ──────────────────────

-- Unread Priority, My Team and HR emails from the last sync, kept (subject and sender only, never
-- the preview or body) so the app can warn before each one turns 7 days old. Replaced on every sync.
CREATE TABLE IF NOT EXISTS watched_emails (
  user_id     uuid        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  email_id    text        NOT NULL,                              -- Gmail message id
  subject     text        NOT NULL DEFAULT '',
  sender      text        NOT NULL DEFAULT '',                   -- the From header
  bucket      text        NOT NULL CHECK (bucket IN ('priority', 'team', 'hr')),
  received_at timestamptz NOT NULL,
  hidden      boolean     NOT NULL DEFAULT false,                -- "stop reminding me about this one"
  PRIMARY KEY (user_id, email_id)
);
CREATE INDEX IF NOT EXISTS watched_emails_user_idx ON watched_emails (user_id, received_at);
