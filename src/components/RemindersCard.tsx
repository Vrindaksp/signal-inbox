"use client";

import { BellRing, CalendarCheck, CalendarDays, Plus, Trash2, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useTextInsert } from "@/hooks/useTextInsert";
import { formatWhen } from "@/lib/format";
import type { Reminder } from "@/lib/types";
import { EmojiPicker } from "./EmojiPicker";
import { CardHeader, EmptyHint } from "./ui";

/** Value for <input type="datetime-local">: the next whole hour, in local time. */
function defaultWhen(): string {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RemindersCard({
  reminders,
  onAdd,
  onDelete,
  onOpenCalendar,
}: {
  reminders: Reminder[];
  onAdd: (title: string, remindAt: string) => void;
  onDelete: (id: string) => void;
  onOpenCalendar: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(defaultWhen);
  const field = useRef<HTMLInputElement>(null);
  const insert = useTextInsert(field, title, setTitle, 200);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = title.trim();
    const at = new Date(when); // datetime-local is interpreted in the browser's timezone
    if (!next || Number.isNaN(at.getTime())) return;
    onAdd(next, at.toISOString());
    setTitle("");
    setAdding(false);
  };

  return (
    <section className="card card-wash hue hue-aqua p-5" aria-label="Calendar reminders">
      <CardHeader
        title="Calendar Reminders"
        count={reminders.length}
        icon={BellRing}
        hue="aqua"
        action={
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              className="btn btn-quiet btn-icon !p-1.5"
              aria-label="Open the calendar"
              title="Open the calendar (C)"
              onClick={onOpenCalendar}
            >
              <CalendarDays size={16} aria-hidden />
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-icon !p-1.5"
              aria-label={adding ? "Cancel new reminder" : "Add a reminder"}
              aria-expanded={adding}
              onClick={() => {
                setAdding((v) => !v);
                setWhen(defaultWhen());
              }}
            >
              {adding ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
            </button>
          </div>
        }
      />

      {adding && (
        <form onSubmit={submit} className="inset mb-3 flex flex-col gap-2 p-2.5">
          <div className="flex gap-2">
            <input
              ref={field}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Remind me to…"
              aria-label="Reminder text"
              maxLength={200}
              className="field"
            />
            <EmojiPicker onInsert={insert} getField={() => field.current} label="Add an emoji or sticker to the reminder" className="btn btn-quiet btn-icon shrink-0" />
          </div>
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            aria-label="Reminder time"
            className="field"
          />
          <button type="submit" className="btn btn-accent" disabled={!title.trim() || !when}>
            Add reminder
          </button>
        </form>
      )}

      {reminders.length === 0 && !adding ? (
        <EmptyHint>No reminders. Say &ldquo;remind me to&hellip;&rdquo; or add one here.</EmptyHint>
      ) : (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {reminders.map((r) => {
            const past = new Date(r.remindAt).getTime() < Date.now();
            return (
              <li
                key={r.id}
                id={`item-${r.id}`}
                className="group flex items-start gap-2.5 rounded-xl px-1.5 py-1.5 hover:bg-inset"
              >
                <div className="min-w-0 flex-1">
                  <p className={`text-sm leading-snug ${past ? "text-muted" : ""}`}>{r.title}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    {formatWhen(r.remindAt)}
                    {r.syncedToGoogle && (
                      <CalendarCheck
                        size={13}
                        aria-label="Synced to Google Calendar"
                        className="text-accent-text"
                      />
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(r.id)}
                  aria-label={`Delete reminder: ${r.title}`}
                  className="shrink-0 cursor-pointer rounded-md p-1 text-muted opacity-60 transition-opacity group-hover:opacity-100 hover:text-danger focus-visible:opacity-100"
                >
                  <Trash2 size={15} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
