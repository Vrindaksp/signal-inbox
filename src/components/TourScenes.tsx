"use client";

import {
  AlarmClock,
  BellRing,
  Check,
  Eye,
  Hourglass,
  Lock,
  Mic,
  MousePointerClick,
  ShieldCheck,
  Smile,
  Volume2,
  X,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { STICKERS } from "@/lib/emoji";
import { BUCKET_HUES, hueClass, type Hue } from "@/lib/hues";
import type { TourSceneId } from "@/lib/tour";

/**
 * The pictures in the welcome tour. Each one is a small, made-up piece of the real screen built from
 * the app's own classes, so it looks like the product in whichever theme is on. Every movement is a
 * CSS animation that starts after `--d` seconds (see "Welcome tour" in globals.css); with reduced
 * motion they are switched off and each picture simply shows its finished state.
 */

/** Start an animation after `seconds`. */
const after = (seconds: number): CSSProperties => ({ "--d": `${seconds}s` }) as CSSProperties;

function Stack({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col justify-center gap-2.5 p-4 sm:p-5">{children}</div>;
}

// ── 1. Sorted inbox ────────────────────────────────────────────────────────
const SORT_ROWS: { from: string; subject: string; bucket: string; hue: Hue }[] = [
  { from: "Dana Lee", subject: "Contract redlines by Friday", bucket: "Priority", hue: BUCKET_HUES.priority },
  { from: "Marcus", subject: "Notes from standup", bucket: "My Team", hue: BUCKET_HUES.team },
  { from: "Benefits team", subject: "Open enrolment closes soon", bucket: "HR", hue: BUCKET_HUES.hr },
  { from: "Weekly Digest", subject: "Ten reads for your week", bucket: "Newsletter", hue: BUCKET_HUES.newsletter },
];

function SortScene() {
  return (
    <Stack>
      {SORT_ROWS.map((row, i) => (
        <div
          key={row.subject}
          className={`inset tour-rise ${hueClass(row.hue)} flex items-center gap-2.5 px-3 py-2.5`}
          style={after(0.2 + i * 0.5)}
        >
          <span className="tile-soft size-8 rounded-full text-xs font-bold">{row.from[0]}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{row.subject}</span>
            <span className="block truncate text-xs text-muted">{row.from}</span>
          </span>
          <span className="chip chip-hue tour-pop shrink-0" style={after(0.7 + i * 0.5)}>
            {row.bucket}
          </span>
        </div>
      ))}
    </Stack>
  );
}

// ── 2. Deadlines, with proof ───────────────────────────────────────────────
function DeadlinesScene() {
  return (
    <Stack>
      <div className={`inset tour-rise ${hueClass("cobalt")} p-3.5`}>
        <div className="flex items-start gap-2.5">
          <span className="tile-soft size-8 rounded-lg">
            <AlarmClock size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Approve contract redlines</p>
            <p className="text-xs text-muted">Fri, 5:00 PM · from Dana Lee</p>
          </div>
        </div>
        <p className="mt-2.5 border-l-4 pl-3 text-sm italic" style={{ borderColor: "var(--hue-line)" }}>
          &ldquo;Could you get the redlines <mark className="tour-mark" style={after(0.9)}>approved by Friday 5pm</mark> so legal can
          sign?&rdquo;
        </p>
        <span className="chip chip-accent tour-pop mt-2.5" style={after(2)}>
          <Check size={13} /> Sentence found, so the deadline stays
        </span>
      </div>

      <div className={`inset tour-rise ${hueClass("alert")} p-3.5`} style={after(3)}>
        <p className="text-sm font-semibold line-through decoration-2">Submit the report by the 15th</p>
        <p className="mt-0.5 text-xs text-muted">The AI guessed this one. No matching sentence in the email.</p>
        <span className="chip chip-danger tour-pop mt-2" style={after(3.9)}>
          <X size={13} /> Dropped: no proof
        </span>
      </div>
    </Stack>
  );
}

// ── 3. Turning a week old ──────────────────────────────────────────────────
function WeekScene() {
  const rows: { subject: string; label: string; urgent: boolean }[] = [
    { subject: "Invoice 4471 is overdue", label: "7 days old today", urgent: true },
    { subject: "Contract redlines by Friday", label: "7 days old tomorrow", urgent: false },
    { subject: "Open enrolment closes soon", label: "7 days old in 2 days", urgent: false },
  ];
  return (
    <Stack>
      <div className={`card card-wash tour-rise ${hueClass("lagoon")} p-4`}>
        <div className="mb-2.5 flex items-center gap-2.5">
          <span className="tile-soft size-8 rounded-lg">
            <Hourglass size={16} />
          </span>
          <p className="flex-1 text-sm font-bold">Turning a week old</p>
          <span className="chip chip-hue">3</span>
        </div>
        <div className="flex flex-col gap-2">
          {rows.map((row, i) => (
            <div
              key={row.subject}
              className="inset tour-rise flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2"
              style={after(0.5 + i * 0.6)}
            >
              <span className="min-w-0 truncate text-sm font-semibold">{row.subject}</span>
              <span
                className={`chip shrink-0 ${row.urgent ? "chip-danger tour-pulse" : "chip-hue " + hueClass("periwinkle")}`}
              >
                {row.label}
              </span>
            </div>
          ))}
        </div>
        <div className="tour-rise mt-3 flex gap-2" style={after(2.6)}>
          <span className="btn !px-3 !py-1 text-xs">Open in Gmail</span>
          <span className="btn !px-3 !py-1 text-xs">Add a follow-up</span>
        </div>
      </div>
    </Stack>
  );
}

// ── 4. Voice ───────────────────────────────────────────────────────────────
function VoiceScene() {
  return (
    <Stack>
      <div className="flex items-center gap-4">
        <div className="relative grid size-16 shrink-0 place-items-center">
          <span className="tour-ring absolute inset-0 rounded-full border-2" style={{ borderColor: "var(--accent-strong)", ...after(0) }} />
          <span className="tour-ring absolute inset-0 rounded-full border-2" style={{ borderColor: "var(--accent-strong)", ...after(0.7) }} />
          <span className="btn btn-accent relative !size-14 !rounded-full !p-0">
            <Mic size={22} />
          </span>
        </div>
        <div className="flex h-10 items-center gap-1">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <span
              key={i}
              className="tour-wave block h-full w-1.5 rounded-full"
              style={{ background: "var(--accent-strong)", ...after(i * 0.11) }}
            />
          ))}
        </div>
      </div>

      <div className="field !rounded-2xl">
        <span className="tour-type inline-block" style={after(0.5)}>
          remind me to call Sam tomorrow at 4pm
        </span>
      </div>

      <div className="inset tour-rise flex items-center gap-2 px-3 py-2.5 text-sm" style={after(3.4)}>
        <Volume2 size={16} className="shrink-0 text-accent-text" />
        <span>Done. I set a reminder for tomorrow at 4:00 PM.</span>
      </div>

      <div className={`inset tour-rise ${hueClass("aqua")} flex items-center gap-2.5 px-3 py-2`} style={after(4.6)}>
        <span className="tile-soft size-8 rounded-lg">
          <BellRing size={16} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">Call Sam</span>
        <span className="chip chip-hue shrink-0">Tomorrow · 4:00 PM</span>
      </div>
    </Stack>
  );
}

// ── 5. Templates, emoji and stickers ───────────────────────────────────────
const blank = "rounded border border-dashed border-[#6b8394] bg-[#eaf0f4] px-1 text-[#2f4455]";

function WriteScene() {
  const stickers = ["urgent", "done", "thanks"].flatMap((id) => STICKERS.filter((s) => s.id === id));
  return (
    <Stack>
      <div className="inset tour-rise p-3.5">
        <p className="text-sm leading-relaxed">
          Hi <span className={blank}>Priya</span>, thank you for <span className={blank}>covering the client call</span>. Because of it,
          the renewal stayed on schedule.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {stickers.map((s, i) => (
            <span key={s.id} className={`inline-block ${i % 2 === 0 ? "-rotate-2" : "rotate-2"}`}>
              <span
                className={`${hueClass(s.hue)} tour-pop flex items-center gap-2 rounded-2xl border-2 px-2.5 py-2 text-xs font-extrabold tracking-wide shadow-md`}
                style={{ background: "var(--hue-soft)", color: "var(--hue-text)", borderColor: "var(--hue-line)", ...after(1.2 + i * 0.7) }}
              >
                <span className="text-xl leading-none">{s.emoji}</span>
                {s.label}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className="inset tour-rise flex items-center gap-2.5 px-3 py-2.5" style={after(0.8)}>
        <span className="btn btn-quiet btn-icon">
          <Smile size={16} />
        </span>
        <span className="min-w-0 flex-1 text-sm text-muted">Emoji and stickers, in any text box</span>
        <span className="flex shrink-0 gap-1 text-lg leading-none">
          {["😀", "👍", "🎉", "🔥"].map((e, i) => (
            <span key={e} className="tour-pop inline-block" style={after(3.4 + i * 0.25)}>
              {e}
            </span>
          ))}
        </span>
      </div>
    </Stack>
  );
}

// ── 6. Calendar (in the calendar's own lavender and lime) ──────────────────
const EVENT_DAYS = new Set([5, 9, 12, 17, 23]);

function CalendarScene() {
  return (
    // The top padding keeps the picture clear of the "Example" label in the stage corner.
    <div className="grid h-full content-center gap-2.5 px-4 pt-12 pb-4 sm:grid-cols-[1.1fr_1fr] sm:px-5">
      <div className="inset tour-rise p-2.5">
        <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} className="font-bold text-muted">
              {d}
            </span>
          ))}
          {Array.from({ length: 28 }, (_, i) => i + 1).map((n) => (
            <span key={n} className={`relative grid h-5 place-items-center rounded-md text-[11px] ${n === 12 ? "cal-lime font-bold" : ""}`}>
              {n}
              {EVENT_DAYS.has(n) && n !== 12 && (
                <span
                  className="tour-pop absolute -bottom-px size-1.5 rounded-full"
                  style={{ background: n % 2 ? "#8c8dbd" : "#3b2c54", ...after(0.6 + (n % 7) * 0.25) }}
                />
              )}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div
          className={`tour-rise ${hueClass("indigo")} rounded-xl px-3 py-1.5 text-xs font-semibold`}
          style={{ background: "var(--hue)", color: "#241a38", ...after(0.9) }}
        >
          Send quote to Ines
          <span className="block font-normal">Wed · 5:00 PM</span>
        </div>
        <div
          className={`tour-rise ${hueClass("aqua")} rounded-xl px-3 py-1.5 text-xs font-semibold`}
          style={{ background: "var(--hue)", color: "#241a38", ...after(1.6) }}
        >
          Contract redlines due
          <span className="block font-normal">Fri · 5:00 PM</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="btn btn-accent tour-press !px-3 !py-1.5 text-xs" style={after(3)}>
            Add to Google Calendar
          </span>
          <span className="chip chip-accent tour-pop" style={after(3.7)}>
            <Check size={13} /> Added
          </span>
        </div>
      </div>
    </div>
  );
}

// ── 7. Private by design ───────────────────────────────────────────────────
function PrivateScene() {
  const points = [
    { icon: Lock, text: "Gmail is read-only. It cannot send, delete or label your mail." },
    { icon: Eye, text: "Gemini sees sender, subject, date and a short preview. Never full emails or attachments." },
    { icon: MousePointerClick, text: "Calendar events and emails happen only when you press the button." },
  ];
  return (
    <Stack>
      <div className="tour-rise flex items-center gap-3">
        <span className={`tile-hue size-14 rounded-2xl ${hueClass("moss")}`}>
          <ShieldCheck size={28} />
        </span>
        <div>
          <p className="font-display text-lg font-bold">You stay in control</p>
          <p className="text-xs text-muted">Nothing happens until you say so</p>
        </div>
      </div>
      {points.map(({ icon: Icon, text }, i) => (
        <div key={text} className={`inset tour-rise ${hueClass("moss")} flex items-center gap-2.5 px-3 py-2.5`} style={after(0.7 + i * 0.8)}>
          <span className="tile-soft size-8 rounded-lg">
            <Icon size={16} />
          </span>
          <span className="min-w-0 flex-1 text-sm leading-snug">{text}</span>
          <Check size={16} className="tour-pop shrink-0 text-accent-text" style={after(1.1 + i * 0.8)} />
        </div>
      ))}
    </Stack>
  );
}

export function TourScene({ id }: { id: TourSceneId }) {
  switch (id) {
    case "sort":
      return <SortScene />;
    case "deadlines":
      return <DeadlinesScene />;
    case "week":
      return <WeekScene />;
    case "voice":
      return <VoiceScene />;
    case "write":
      return <WriteScene />;
    case "calendar":
      return <CalendarScene />;
    case "private":
      return <PrivateScene />;
  }
}
