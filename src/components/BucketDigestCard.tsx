"use client";

import { Loader2, Mail, RefreshCw } from "lucide-react";
import { formatRelative } from "@/lib/format";
import { BUCKET_HUES, hueClass } from "@/lib/hues";
import { BUCKET_LABELS, type BucketDigest, type Profile, type SenderRule, type TriageBucket } from "@/lib/types";
import { BUCKET_ICONS } from "./bucket-icons";
import { SenderChips } from "./SenderChips";

/** The selected bucket: its count and a one-line AI digest. Never a list of raw emails. */
export function BucketDigestCard({
  bucket,
  profile,
  syncing,
  senderRules,
  onSync,
  onRule,
}: {
  bucket: BucketDigest;
  profile: Profile;
  syncing: boolean;
  senderRules: SenderRule[];
  onSync: () => void;
  onRule: (sender: string, bucket: TriageBucket | null) => void;
}) {
  const label = BUCKET_LABELS[bucket.bucket];
  const Icon = BUCKET_ICONS[bucket.bucket];
  const neverSynced = !profile.lastSyncedAt;
  // Gmail's own SPAM label always wins over a rule, so in Spam only senders you pinned there can be changed.
  const ruled = new Set(senderRules.map((r) => r.sender));
  const senders = bucket.bucket === "spam" ? bucket.senders.filter((s) => ruled.has(s.sender)) : bucket.senders;

  return (
    <section
      id="bucket-digest"
      className={`card card-wash ${hueClass(BUCKET_HUES[bucket.bucket])} p-6`}
      aria-label={`${label} digest`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="tile-hue size-12 rounded-2xl" aria-hidden>
            <Icon size={22} />
          </span>
          <div>
            <p className="eyebrow">Active bucket</p>
            <h2 className="mt-0.5 text-xl font-semibold">{label}</h2>
          </div>
        </div>
        <p
          className="text-4xl leading-none font-bold tabular-nums"
          style={{ color: "var(--hue-text)" }}
          aria-label={`${bucket.count} emails`}
        >
          {bucket.count}
        </p>
      </div>

      {bucket.digest ? (
        <p className="mt-4 text-[1.0625rem] leading-snug">{bucket.digest}</p>
      ) : (
        <p className="mt-4 text-[1.0625rem] leading-snug text-muted">
          {!profile.googleConnected
            ? "Connect Gmail & Calendar to get a one-line digest of every bucket."
            : neverSynced
              ? "Run your first sync to triage your recent mail."
              : `Nothing in ${label} right now.`}
        </p>
      )}

      <SenderChips senders={senders} rules={senderRules} onRule={onRule} />

      <div className="mt-5 flex items-center justify-between gap-3 text-xs text-muted">
        <span>{profile.lastSyncedAt ? `Synced ${formatRelative(profile.lastSyncedAt)}` : "Not synced yet"}</span>
        {profile.googleConnected ? (
          <button type="button" className="btn btn-quiet !py-1" onClick={onSync} disabled={syncing}>
            {syncing ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
            {syncing ? "Syncing" : "Sync"}
          </button>
        ) : (
          <a href="/api/auth/google" className="btn btn-accent !py-1">
            <Mail size={14} aria-hidden />
            Connect
          </a>
        )}
      </div>
    </section>
  );
}
