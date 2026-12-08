"use client";

import { ChartColumn } from "lucide-react";
import { BUCKET_HUES, hueClass } from "@/lib/hues";
import { BUCKET_LABELS, type BucketDigest, type BucketId } from "@/lib/types";
import { CardHeader, EmptyHint } from "./ui";

/** Short names so eight columns fit on a phone. */
const SHORT: Record<BucketId, string> = {
  priority: "Priority",
  team: "Team",
  hr: "HR",
  unread: "Unread",
  newsletter: "News",
  social: "Social",
  promotional: "Promo",
  spam: "Spam",
};

/**
 * How the last sync split your inbox: one pill-shaped bar per bucket, in that bucket's colour, as
 * in the reference picture's overview chart. The heights are the counts the buckets already show
 * (tallied by code); pressing a bar opens that bucket.
 */
export function InboxMix({
  buckets,
  active,
  onSelect,
}: {
  buckets: BucketDigest[];
  active: BucketId;
  onSelect: (bucket: BucketId) => void;
}) {
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  const max = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <section className="card card-wash hue hue-mist p-4 sm:p-5" aria-label="Inbox mix">
      <CardHeader title="Inbox Mix" count={total} icon={ChartColumn} hue="mist" />
      {total === 0 ? (
        <EmptyHint>Nothing is filed yet. Sync Gmail and the split of your inbox appears here.</EmptyHint>
      ) : (
        <ul className="flex items-end gap-1 sm:gap-2.5">
          {buckets.map(({ bucket, count }) => {
            const label = BUCKET_LABELS[bucket];
            const isActive = bucket === active;
            return (
              <li key={bucket} className={`${hueClass(BUCKET_HUES[bucket])} flex min-w-0 flex-1 flex-col items-center gap-1.5`}>
                <span className="text-xs font-bold tabular-nums">{count}</span>
                <div className="relative h-28 w-full">
                  <button
                    type="button"
                    onClick={() => onSelect(bucket)}
                    aria-label={`${label}: ${count} email${count === 1 ? "" : "s"}. Open this bucket.`}
                    aria-pressed={isActive}
                    title={`${label}: ${count}`}
                    className={`absolute inset-x-0.5 bottom-0 mx-auto max-w-10 cursor-pointer rounded-full border transition-[filter] hover:brightness-110 sm:inset-x-1 ${
                      isActive ? "ring-2 ring-ink ring-offset-1 ring-offset-transparent" : ""
                    } ${count === 0 ? "opacity-40" : ""}`}
                    style={{
                      height: `${Math.max(7, (count / max) * 100)}%`,
                      background: "linear-gradient(180deg, color-mix(in srgb, var(--hue) 70%, white), var(--hue))",
                      borderColor: "color-mix(in srgb, var(--hue) 70%, black)",
                      boxShadow: "var(--shadow-raised)",
                    }}
                  />
                </div>
                <span
                  className={`-mx-1 max-w-[calc(100%+0.5rem)] truncate text-[10px] sm:mx-0 sm:max-w-full sm:text-[11px] ${isActive ? "font-bold" : "font-semibold text-muted"}`}
                >
                  {SHORT[bucket]}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
