"use client";

import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { BucketDigest, BucketId, Profile } from "@/lib/types";
import { BucketNav } from "./BucketNav";
import { ConnectCard } from "./ConnectCard";
import { ProfileCard } from "./ProfileCard";

export function Sidebar(props: {
  profile: Profile;
  buckets: BucketDigest[];
  activeBucket: BucketId;
  syncing: boolean;
  digestSending: boolean;
  onSelectBucket: (bucket: BucketId) => void;
  onProfileChange: (patch: Partial<Pick<Profile, "name" | "role" | "email" | "autoBriefing">>) => void;
  onSync: () => void;
  onSendDigest: () => void;
}) {
  return (
    <aside className="navy panel-navy flex flex-col gap-3.5 p-3.5 lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] lg:overflow-y-auto">
      <div className="flex items-center gap-2.5 px-1">
        <span aria-hidden className="tile-icon !h-9 !w-9 !rounded-xl">
          <span className="h-2.5 w-2.5 rounded-full bg-accent-ink" />
        </span>
        <span className="text-lg font-bold tracking-tight">Signal Inbox</span>
      </div>

      <ProfileCard profile={props.profile} onChange={props.onProfileChange} />
      <BucketNav buckets={props.buckets} active={props.activeBucket} onSelect={props.onSelectBucket} />
      <ConnectCard
        profile={props.profile}
        syncing={props.syncing}
        digestSending={props.digestSending}
        onSync={props.onSync}
        onSendDigest={props.onSendDigest}
      />
      {props.profile.isAdmin && (
        <Link href="/admin" className="btn w-full" title="Manage who can use Signal Inbox">
          <ShieldCheck size={15} aria-hidden />
          Admin console
        </Link>
      )}
    </aside>
  );
}
