"use client";

import { CalendarCheck, CalendarClock, CalendarPlus, ChevronRight, ListPlus, Quote, X } from "lucide-react";
import { formatWhen, senderName } from "@/lib/format";
import { hueClass } from "@/lib/hues";
import type { ActionItem } from "@/lib/types";
import { CardHeader, EmptyHint } from "./ui";

function DueChip({ item }: { item: ActionItem }) {
  if (!item.dueAt) return <span className="chip">{item.dueText ? `Due: ${item.dueText}` : "No date found"}</span>;
  const msLeft = new Date(item.dueAt).getTime() - Date.now();
  const overdue = msLeft < 0;
  // Red once it is late, strong blue inside 48 hours, pale blue otherwise.
  const tone = overdue ? "chip-danger" : msLeft < 48 * 3_600_000 ? `chip-hue ${hueClass("periwinkle")}` : `chip-hue ${hueClass("ice")}`;
  return (
    <span className={`chip ${tone}`}>
      {overdue ? "Overdue · " : "Due "}
      {formatWhen(item.dueAt)}
    </span>
  );
}

/** Work deadlines Gemini found in email, each one click from the to-do list or the calendar. */
export function DeadlinesCard({
  deadlines,
  connected,
  onMoveToTodo,
  onAddToCalendar,
  onDismiss,
}: {
  deadlines: ActionItem[];
  connected: boolean;
  onMoveToTodo: (id: string) => void;
  onAddToCalendar: (item: ActionItem) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <section className="card card-wash hue hue-cobalt p-5" aria-label="Detected work deadlines">
      <CardHeader title="Detected Work Deadlines" count={deadlines.length} icon={CalendarClock} hue="cobalt" />

      {deadlines.length === 0 ? (
        <EmptyHint>
          {connected
            ? "No work deadlines found in your recent mail. New ones appear after a sync."
            : "Connect Gmail and sync to see deadlines pulled from your email."}
        </EmptyHint>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {deadlines.map((item) => (
            <li
              key={item.id}
              id={`item-${item.id}`}
              className="inset flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug font-semibold">{item.title}</p>
                {item.why && <p className="mt-0.5 text-xs leading-snug text-muted">{item.why}</p>}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <DueChip item={item} />
                  {(item.sourceFrom || item.sourceSubject) && (
                    <span className="min-w-0 truncate text-xs text-muted">
                      {item.sourceFrom ? senderName(item.sourceFrom) : ""}
                      {item.sourceFrom && item.sourceSubject ? " · " : ""}
                      {item.sourceSubject}
                    </span>
                  )}
                </div>
                {item.evidence && (
                  <details className="group mt-2 text-xs">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md font-semibold text-accent-text select-none [&::-webkit-details-marker]:hidden">
                      <ChevronRight size={13} aria-hidden className="transition-transform group-open:rotate-90" />
                      Show source
                    </summary>
                    <blockquote className="mt-1.5 flex gap-2 rounded-xl border-l-2 border-accent-strong bg-surface px-3 py-2 leading-snug">
                      <Quote size={12} aria-hidden className="mt-0.5 shrink-0 text-muted" />
                      <span>
                        <span className="font-medium">&ldquo;{item.evidence}&rdquo;</span>
                        <span className="mt-1 block text-muted">
                          Copied from the email&apos;s subject or preview, so you can check it yourself.
                        </span>
                      </span>
                    </blockquote>
                  </details>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button type="button" className="btn btn-accent" onClick={() => onMoveToTodo(item.id)}>
                  <ListPlus size={15} aria-hidden />
                  Move to To-Do
                </button>
                {item.onCalendar ? (
                  <span className={`chip chip-hue ${hueClass("teal")} h-8 px-2.5`} title="Already on your calendar">
                    <CalendarCheck size={14} aria-hidden />
                    On calendar
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => onAddToCalendar(item)}
                    disabled={!item.dueAt}
                    aria-label={`Add "${item.title}" to calendar`}
                    title={item.dueAt ? "Add to Calendar" : "No date was found in the email, so it cannot be scheduled"}
                  >
                    <CalendarPlus size={16} aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-quiet btn-icon"
                  onClick={() => onDismiss(item.id)}
                  aria-label={`Dismiss "${item.title}"`}
                  title="Dismiss"
                >
                  <X size={16} aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
