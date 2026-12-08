"use client";

import { CalendarCheck, Loader2, Mail, RefreshCw, Send } from "lucide-react";
import { formatRelative } from "@/lib/format";
import type { Profile } from "@/lib/types";

/** 18432 becomes "18.4k". */
function formatTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

export function ConnectCard({
  profile,
  syncing,
  digestSending,
  onSync,
  onSendDigest,
}: {
  profile: Profile;
  syncing: boolean;
  digestSending: boolean;
  onSync: () => void;
  onSendDigest: () => void;
}) {
  if (!profile.googleConnected) {
    return (
      <section className="card p-5" aria-label="Connect Google">
        <p className="text-sm text-muted">
          Read-only Gmail access to triage your mail, and Calendar access to add reminders. Nothing is sent or deleted.
        </p>
        {/* A plain link: this starts a full-page redirect to Google. */}
        <a href="/api/auth/google" className="btn btn-accent mt-4 w-full py-2.5">
          <Mail size={16} aria-hidden />
          Connect Gmail &amp; Calendar
        </a>
      </section>
    );
  }

  return (
    <section className="card p-5" aria-label="Google connection">
      <div className="flex items-start gap-2.5">
        <CalendarCheck size={18} aria-hidden className="mt-0.5 shrink-0 text-accent-text" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Gmail &amp; Calendar connected</p>
          <p className="truncate text-xs text-muted">{profile.googleEmail}</p>
          <p className="mt-0.5 text-xs text-muted">
            {profile.lastSyncedAt ? `Synced ${formatRelative(profile.lastSyncedAt)}` : "Not synced yet"}
          </p>
          {profile.lastSyncScanned !== null && (
            <p
              className="mt-0.5 text-xs text-muted"
              title="Only sender, subject, date and a short preview are read. Never the full message."
            >
              Last sync read {profile.lastSyncScanned} email{profile.lastSyncScanned === 1 ? "" : "s"}
              {profile.lastSyncTokens ? ` · ${formatTokens(profile.lastSyncTokens)} Gemini tokens` : ""}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-accent" onClick={onSync} disabled={syncing}>
          {syncing ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />}
          {syncing ? "Syncing" : "Sync now"}
        </button>
        <button type="button" className="btn" onClick={onSendDigest} disabled={digestSending}>
          {digestSending ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />}
          Email digest
        </button>
      </div>
    </section>
  );
}
