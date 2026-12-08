"use client";

import { Check, Pin, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { BUCKET_HUES, hueClass } from "@/lib/hues";
import {
  BUCKET_LABELS,
  TRIAGE_BUCKETS,
  type SenderRule,
  type SenderStat,
  type TriageBucket,
} from "@/lib/types";
import { BUCKET_ICONS } from "./bucket-icons";

/** One sender in a bucket. Clicking it opens a menu to file that sender somewhere else for good. */
function SenderChip({
  sender,
  rule,
  onRule,
}: {
  sender: SenderStat;
  rule: TriageBucket | undefined;
  onRule: (sender: string, bucket: TriageBucket | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Close on a click elsewhere or Escape, and give focus back to the chip.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const choose = (bucket: TriageBucket | null) => {
    setOpen(false);
    onRule(sender.sender, bucket);
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        className="chip cursor-pointer hover:brightness-105"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={`${sender.sender}: ${sender.count} email${sender.count === 1 ? "" : "s"}. Click to file this sender somewhere else.`}
        onClick={() => setOpen((v) => !v)}
      >
        {rule && <Pin size={11} aria-label="Pinned by you" className="shrink-0 text-accent-text" />}
        <span className="max-w-36 truncate">{sender.name}</span>
        <span className="tabular-nums opacity-70">{sender.count}</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={`File ${sender.name} in`}
          className="card absolute top-full left-0 z-30 mt-1.5 w-56 p-1.5"
        >
          <p className="eyebrow truncate px-2.5 pt-1.5 pb-1">Always file {sender.name} in</p>
          {TRIAGE_BUCKETS.map((bucket) => {
            const Icon = BUCKET_ICONS[bucket];
            return (
              <button
                key={bucket}
                type="button"
                role="menuitemradio"
                aria-checked={rule === bucket}
                className={`${hueClass(BUCKET_HUES[bucket])} flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-inset`}
                onClick={() => choose(bucket)}
              >
                <span className="tile-soft size-6 rounded-lg" aria-hidden>
                  <Icon size={13} />
                </span>
                <span className="flex-1">{BUCKET_LABELS[bucket]}</span>
                {rule === bucket && <Check size={14} aria-hidden className="text-accent-text" />}
              </button>
            );
          })}
          {rule && (
            <button
              type="button"
              role="menuitem"
              className="mt-1 flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-t border-line px-2 py-2 text-left text-sm text-muted hover:bg-inset hover:text-ink"
              onClick={() => choose(null)}
            >
              <RotateCcw size={14} aria-hidden className="ml-1" />
              Back to automatic
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The biggest senders in the active bucket: a way to correct the filing without ever listing emails. */
export function SenderChips({
  senders,
  rules,
  onRule,
}: {
  senders: SenderStat[];
  rules: SenderRule[];
  onRule: (sender: string, bucket: TriageBucket | null) => void;
}) {
  if (senders.length === 0) return null;
  const ruleOf = new Map(rules.map((r) => [r.sender, r.bucket]));
  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5" aria-label="Top senders">
      <span className="eyebrow mr-1">Top senders</span>
      {senders.map((s) => (
        <SenderChip key={s.sender} sender={s} rule={ruleOf.get(s.sender)} onRule={onRule} />
      ))}
    </div>
  );
}
