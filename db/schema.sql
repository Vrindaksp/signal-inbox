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
