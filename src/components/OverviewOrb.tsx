"use client";

import { RotateCcw, Square, X } from "lucide-react";
import { useId, type CSSProperties } from "react";
import { useDialog } from "@/hooks/useDialog";
import { hueClass, type Hue } from "@/lib/hues";
import type { BriefingState } from "./VoiceBar";

export interface OverviewFacts {
  priority: number;
  /** "Dana Lee 2 · Accounts 1": who the Priority mail is from. Empty when there is none. */
  priorityFrom: string;
  todos: number;
  deadlines: number;
  /** The next thing coming up, from the banner's plain-code summary. */
  next: string | null;
}

function Tile({ count, label, hue }: { count: number; label: string; hue: Hue }) {
  return (
    <li className={`${hueClass(hue)} ${count > 0 ? "stat-tile" : "stat-tile-soft"} px-2 py-2.5`}>
      <span className="font-display block text-2xl leading-none font-bold tabular-nums">{count}</span>
      <span className={`mt-1 block text-xs font-semibold ${count > 0 ? "" : "text-muted"}`}>{label}</span>
    </li>
  );
}

const delay = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

/** The circle. It breathes when idle, turns while thinking, and pulses with a waveform while speaking. */
function Orb({ state }: { state: BriefingState }) {
  return (
    <div className={`orb orb-${state}`} aria-hidden>
      <span className="orb-ring" style={delay(0)} />
      <span className="orb-ring" style={delay(0.75)} />
      <span className="orb-ring" style={delay(1.5)} />
      <span className="orb-core" />
      <span className="orb-bars">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <span key={i} className="orb-bar" style={delay(i * 0.1)} />
        ))}
      </span>
    </div>
  );
}

/**
 * The daily overview: a big voice circle that reads out the day (priority mail and who it is from,
 * deadlines, the schedule, to-dos) while showing the same things as tiles and as text. The speaking
 * itself is the dashboard's: this only shows its state and sends Stop, Hear again and Close back.
 * A modal dialog (see useDialog), so Escape closes it.
 */
export function OverviewOrb({
  open,
  onClose,
  greeting,
  name,
  state,
  text,
  needsGesture,
  onStop,
  onReplay,
  facts,
}: {
  open: boolean;
  onClose: () => void;
  greeting: string;
  name: string;
  state: BriefingState;
  /** The overview as words, or null while it is being put together (or if that failed). */
  text: string | null;
  needsGesture: boolean;
  onStop: () => void;
  onReplay: () => void;
  facts: OverviewFacts;
}) {
  const panel = useDialog(open, onClose);
  const titleId = useId();
  if (!open) return null;

  const failed = state === "idle" && text === null;
  const status =
    state === "loading"
      ? "Putting your day together…"
      : state === "speaking"
        ? "Speaking…"
        : failed
          ? "I could not put your overview together just now."
          : needsGesture
            ? "Tap anywhere to hear it. You can read it below."
            : "That is your day.";

  return (
    <div className="fixed inset-0 z-50 flex overflow-y-auto p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fixed inset-0 bg-[#0b1620]/70" aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="navy card card-hero relative m-auto w-full max-w-lg p-5 text-center outline-none sm:p-7"
      >
        <button type="button" className="btn btn-quiet btn-icon absolute top-3 right-3" onClick={onClose} aria-label="Close the overview">
          <X size={18} aria-hidden />
        </button>

        <p className="eyebrow">Your day</p>
        <h2 id={titleId} className="text-2xl leading-tight font-bold">
          {greeting}
          {name ? `, ${name}` : ""}
        </h2>

        <div className="my-6 grid place-items-center">
          <Orb state={state} />
        </div>

        <p aria-live="polite" className="min-h-6 text-sm font-semibold">
          {status}
        </p>

        <ul className="mt-4 grid grid-cols-3 gap-2.5" aria-label="Your day at a glance">
          <Tile count={facts.priority} label="priority" hue="teal" />
          <Tile count={facts.todos} label={facts.todos === 1 ? "open to-do" : "open to-dos"} hue="periwinkle" />
          <Tile count={facts.deadlines} label={facts.deadlines === 1 ? "deadline" : "deadlines"} hue="ice" />
        </ul>
        {facts.priorityFrom && (
          <p className="mt-3 text-xs text-muted">
            <span className="font-semibold">Priority from:</span> {facts.priorityFrom}
          </p>
        )}
        {facts.next && (
          <p className="mt-1 text-xs text-muted">
            <span className="font-semibold">Next up:</span> {facts.next}
          </p>
        )}

        {text && (
          <p className="inset mt-4 max-h-40 overflow-y-auto p-3.5 text-left text-sm leading-relaxed" tabIndex={0} aria-label="What the overview says">
            {text}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {state === "speaking" ? (
            <button type="button" className="btn" onClick={onStop}>
              <Square size={14} aria-hidden /> Stop
            </button>
          ) : (
            state === "idle" && (
              <button type="button" className="btn" onClick={onReplay}>
                <RotateCcw size={15} aria-hidden /> {failed ? "Try again" : "Hear it again"}
              </button>
            )
          )}
          <button type="button" className="btn btn-accent" onClick={onClose}>
            Open my dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
