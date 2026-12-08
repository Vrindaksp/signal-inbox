"use client";

import { CalendarCheck, CalendarClock, CalendarPlus, ListPlus, X } from "lucide-react";
import { formatWhen, senderName } from "@/lib/format";
import { hueClass } from "@/lib/hues";
import type { ActionItem } from "@/lib/types";
import { CardHeader, EmptyHint } from "./ui";

function DueChip({ item }: { item: ActionItem }) {
  if (!item.dueAt) return <span className="chip">{item.dueText ? `Due: ${item.dueText}` : "No date found"}</span>;
  const msLeft = new Date(item.dueAt).getTime() - Date.now();
  const overdue = msLeft < 0;
  // Red once it is late, amber inside 48 hours, calm sky blue otherwise.
  const tone = overdue ? "chip-danger" : msLeft < 48 * 3_600_000 ? `chip-hue ${hueClass("amber")}` : `chip-hue ${hueClass("sky")}`;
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
    <section className="card p-5" aria-label="Detected work deadlines">
      <CardHeader title="Detected Work Deadlines" count={deadlines.length} icon={CalendarClock} hue="orange" />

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
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button type="button" className="btn btn-accent" onClick={() => onMoveToTodo(item.id)}>
                  <ListPlus size={15} aria-hidden />
                  Move to To-Do
                </button>
                {item.onCalendar ? (
                  <span className={`chip chip-hue ${hueClass("sky")} h-8 px-2.5`} title="Already on your calendar">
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
