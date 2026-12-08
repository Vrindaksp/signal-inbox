"use client";

import { BUCKET_HUES, hueClass } from "@/lib/hues";
import { BUCKET_LABELS, type BucketDigest, type BucketId } from "@/lib/types";
import { BUCKET_ICONS } from "./bucket-icons";

/** The eight buckets with live counts. Picking one shows its digest in the centre column. */
export function BucketNav({
  buckets,
  active,
  onSelect,
}: {
  buckets: BucketDigest[];
  active: BucketId;
  onSelect: (bucket: BucketId) => void;
}) {
  return (
    <nav className="card p-2.5" aria-label="Buckets">
      <p className="eyebrow px-2.5 pt-1.5 pb-2">Buckets</p>
      <ul className="flex flex-col gap-0.5">
        {buckets.map(({ bucket, count }) => {
          const Icon = BUCKET_ICONS[bucket];
          const isActive = bucket === active;
          return (
            <li key={bucket}>
              <button
                type="button"
                onClick={() => onSelect(bucket)}
                aria-current={isActive ? "true" : undefined}
                className={`${hueClass(BUCKET_HUES[bucket])} flex w-full cursor-pointer items-center gap-2.5 rounded-full py-1.5 pr-3 pl-2 text-left text-sm transition-colors ${
                  isActive ? "nav-active font-semibold" : "border border-transparent hover:bg-inset"
                }`}
              >
                <span className={`${isActive ? "tile-hue" : "tile-soft"} size-7 rounded-lg`} aria-hidden>
                  <Icon size={15} />
                </span>
                <span className="flex-1">{BUCKET_LABELS[bucket]}</span>
                <span
                  className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-bold tabular-nums ${
                    count > 0 ? "count-hue" : "text-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
