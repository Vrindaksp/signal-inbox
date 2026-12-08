// Types and constants shared by the server and the browser. Keep this file free
// of Node-only imports so client components can use it.

export const BUCKETS = [
  "priority",
  "team",
  "hr",
  "unread",
  "newsletter",
  "social",
  "promotional",
  "spam",
] as const;
export type BucketId = (typeof BUCKETS)[number];

/** Buckets an email can be filed under. "unread" is derived from Gmail's UNREAD label. */
export const TRIAGE_BUCKETS = BUCKETS.filter((b) => b !== "unread") as Exclude<BucketId, "unread">[];
export type TriageBucket = (typeof TRIAGE_BUCKETS)[number];

export const BUCKET_LABELS: Record<BucketId, string> = {
  priority: "Priority",
  team: "My Team",
  hr: "HR",
  unread: "Unread",
  newsletter: "Newsletter",
  social: "Social",
  promotional: "Promotional",
  spam: "Spam",
};

export type Theme = "light" | "dark";
export type ActionStatus = "detected" | "todo" | "done" | "dismissed";

export interface Profile {
  id: string;
  name: string;
  role: string;
  email: string | null;
  theme: Theme;
  autoBriefing: boolean;
  timezone: string;
  googleEmail: string | null;
  googleConnected: boolean;
  lastSyncedAt: string | null;
  /** Emails the last sync looked at, and the Gemini tokens it used (null before the first sync). */
  lastSyncScanned: number | null;
  lastSyncTokens: number | null;
  /** True when this person's Google account is listed in the server's ADMIN_EMAILS. */
  isAdmin: boolean;
  /** True for admins and for view-only reviewers (ADMIN_VIEWER_EMAILS): may open the admin console. */
  canViewAdmin: boolean;
}

/** A sender that contributed to a bucket's count. Only the address and display name are kept. */
export interface SenderStat {
  /** Lower-cased email address: the key a sender rule is stored under. */
  sender: string;
  name: string;
  count: number;
}

export interface BucketDigest {
  bucket: BucketId;
  count: number;
  digest: string;
  /** Biggest senders in this bucket, so the user can correct the filing. */
  senders: SenderStat[];
}

/** "Always file mail from this sender in this bucket." Applied by code after Gemini triages. */
export interface SenderRule {
  sender: string;
  bucket: TriageBucket;
}

export interface ActionItem {
  id: string;
  title: string;
  status: ActionStatus;
  dueAt: string | null;
  dueText: string | null;
  sourceSubject: string | null;
  sourceFrom: string | null;
  /** Why Gemini thinks this needs the user, in a sentence (detected deadlines only). */
  why: string | null;
  /** A phrase copied from the email that states the task or date; verified before it is stored. */
  evidence: string | null;
  onCalendar: boolean;
  createdAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  remindAt: string;
  syncedToGoogle: boolean;
}

export interface Note {
  id: string;
  content: string;
  createdAt: string;
}

/** An unread Priority, My Team or HR email being watched so the person is reminded before it is a week old. */
export interface WatchedEmail {
  /** The Gmail message id. */
  id: string;
  subject: string;
  /** The From header as sent, for example "Dana Lee <dana@client-corp.test>". */
  from: string;
  bucket: "priority" | "team" | "hr";
  /** When Gmail received it. */
  receivedAt: string;
}

export interface DashboardData {
  profile: Profile;
  buckets: BucketDigest[];
  /** Items with status "detected": deadlines found in email, awaiting a decision. */
  deadlines: ActionItem[];
  /** Items with status "todo" or "done". */
  todos: ActionItem[];
  reminders: Reminder[];
  notes: Note[];
  senderRules: SenderRule[];
  /** Unread Priority, My Team and HR mail, oldest first, with whatever the person has not hidden. */
  watched: WatchedEmail[];
}

export type VoiceIntent =
  | "ADD_TODO"
  | "ADD_REMINDER"
  | "ADD_NOTE"
  | "SWITCH_THEME"
  | "READ_BRIEFING"
  | "ASK"
  | "UNKNOWN";

export interface VoiceCommandResult {
  intent: VoiceIntent;
  /** What to show and speak back to the user. */
  reply: string;
  todo?: ActionItem;
  reminder?: Reminder;
  note?: Note;
  theme?: Theme;
}

// ── Admin ────────────────────────────────────────────────────────────────

/** One person who has connected Gmail. Only who they are and how much they use the app. */
export interface AdminPerson {
  id: string;
  name: string;
  role: string;
  email: string;
  isAdmin: boolean;
  /** A view-only reviewer (ADMIN_VIEWER_EMAILS). */
  isViewer: boolean;
  isYou: boolean;
  /** Paused by an admin: cannot use the app or reconnect Gmail. */
  blocked: boolean;
  joinedAt: string;
  lastSyncedAt: string | null;
  /** Emails the last sync looked at. */
  lastSyncScanned: number | null;
  syncs30d: number;
  tokens30d: number;
}

export interface AdminSettings {
  /** Lower-case domains such as "acme.com". Empty means any Google account may connect. */
  allowedDomains: string[];
  /** Gemini tokens one person may use for syncing in 30 days. Null means no limit. */
  monthlyTokenLimit: number | null;
}

export type ActivityKind = "sync" | "connect" | "admin";

export interface ActivityEntry {
  id: string;
  at: string;
  kind: ActivityKind;
  actor: string;
  action: string;
  subject: string;
  scanned: number | null;
  tokens: number | null;
}

export interface AdminOverview {
  /** The server's ADMIN_EMAILS, for display. */
  admins: string[];
  /** The server's ADMIN_VIEWER_EMAILS (view-only reviewers), for display. */
  viewers: string[];
  /** True when the person looking is a view-only reviewer: the page shows no controls. */
  readOnly: boolean;
  totals: {
    people: number;
    activeThisWeek: number;
    paused: number;
    /** Browsers that opened the app but never connected Gmail. They hold no mail data. */
    visitors: number;
    syncs30d: number;
    emailsRead30d: number;
    tokens30d: number;
  };
  people: AdminPerson[];
  settings: AdminSettings;
  activity: ActivityEntry[];
}
