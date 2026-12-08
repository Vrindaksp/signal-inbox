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
