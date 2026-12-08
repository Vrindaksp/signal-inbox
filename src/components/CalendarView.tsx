"use client";

import { CalendarDays, ChevronLeft, ChevronRight, ListPlus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import {
  addDays,
  addMonths,
  buildEntries,
  labelDay,
  layoutDay,
  monthGrid,
  sameMonth,
  startOfWeek,
  usableZone,
  VISUAL_MINUTES,
  zoned,
  type CalEntry,
  type CalKind,
  type DayKey,
  type Placed,
} from "@/lib/calendar";
import { hueClass, type Hue } from "@/lib/hues";
import type { DashboardData } from "@/lib/types";
import { useDialog } from "@/hooks/useDialog";

type View = "day" | "week" | "month";

const HOUR_H = 60; // px per hour in the time grid
const VIEWS: { value: View; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];
const KIND_LABEL: Record<CalKind, string> = { deadline: "Deadline", reminder: "Reminder", todo: "To-do" };
const KIND_HUE: Record<CalKind, Hue> = { deadline: "indigo", reminder: "aqua", todo: "teal" };
const hueFor = (e: CalEntry): Hue => (e.overdue ? "alert" : KIND_HUE[e.kind]);
/** A solid block in the entry's hue. The icon/ink colour is set per hue in globals.css. */
const BLOCK_STYLE = { background: "var(--hue)", color: "var(--tile-ink)" } as const;

const hourLabel = (h: number) => (h === 0 || h === 24 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`);

interface Handlers {
  onAddReminder: (title: string, atIso: string) => void;
  onDeleteReminder: (id: string) => void;
  onMoveToTodo: (id: string) => void;
  onToggleTodo: (id: string, status: "todo" | "done") => void;
}

/**
 * The calendar: a month picker with a checklist on the left and a day, week or month view on
 * the right. It lays out what Signal Inbox knows (reminders, to-dos with a date, detected
 * deadlines). It does not read the rest of your Google Calendar.
 */
export function CalendarView({
  open,
  onClose,
  data,
  ...handlers
}: { open: boolean; onClose: () => void; data: DashboardData } & Handlers) {
  if (!open) return null;
  return <CalendarDialog onClose={onClose} data={data} {...handlers} />;
}

function CalendarDialog({
  onClose,
  data,
  onAddReminder,
  onDeleteReminder,
  onMoveToTodo,
  onToggleTodo,
}: { onClose: () => void; data: DashboardData } & Handlers) {
  const dialog = useDialog(true, onClose);
  const titleId = useId();
  const tz = usableZone(data.profile.timezone);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const today = zoned(now, tz).day;

  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState<DayKey>(today);
  const [miniMonth, setMiniMonth] = useState<DayKey>(today);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const entries = useMemo(() => buildEntries(data, now), [data, now]);
  const busyDays = useMemo(() => new Set(entries.map((e) => zoned(e.at, tz).day)), [entries, tz]);
  const selected = entries.find((e) => e.id === selectedId) ?? null;

  const days = useMemo<DayKey[]>(() => {
    if (view === "day") return [cursor];
    if (view === "week") return Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor), i));
    return monthGrid(cursor);
  }, [view, cursor]);

  const select = (day: DayKey) => {
    setCursor(day);
    setMiniMonth(day);
  };
  const step = (direction: 1 | -1) => select(view === "month" ? addMonths(cursor, direction) : addDays(cursor, direction * (view === "week" ? 7 : 1)));

  const title = (() => {
    if (view === "day") return labelDay(cursor, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    if (view === "month") return labelDay(cursor, { month: "long", year: "numeric" });
    const first = days[0];
    const last = days[6];
    const year = labelDay(last, { year: "numeric" });
    return sameMonth(first, last)
      ? `${labelDay(first, { month: "long", day: "numeric" })} – ${labelDay(last, { day: "numeric" })}, ${year}`
      : `${labelDay(first, { month: "short", day: "numeric" })} – ${labelDay(last, { month: "short", day: "numeric" })}, ${year}`;
  })();

  const checklist = [...data.todos.filter((t) => t.status === "todo"), ...data.todos.filter((t) => t.status === "done")];

  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-2 sm:p-5" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-[#0b1620]/55" aria-hidden />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="card cal cal-lav relative flex h-[min(48rem,calc(100vh-1rem))] w-full max-w-6xl flex-col overflow-hidden p-4 outline-none sm:p-5"
      >
        {/* Header: title, view switch, add, close */}
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h2 id={titleId} className="flex items-center gap-2.5 text-2xl font-bold tracking-tight">
              <span className="tile-icon !size-10 !rounded-xl" aria-hidden>
                <CalendarDays size={20} />
              </span>
              My Calendar
            </h2>
            <p className="mt-1 text-xs text-muted">
              Your reminders, to-dos and detected deadlines. Other Google Calendar events are not shown.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Calendar view" className="segmented">
              {VIEWS.map(({ value, label }) => (
                <button key={value} type="button" role="radio" aria-checked={view === value} onClick={() => setView(value)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="relative">
              <button type="button" className="btn btn-accent" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
                <Plus size={15} aria-hidden />
                Add reminder
              </button>
              {adding && (
                <AddReminderForm
                  day={cursor}
                  today={today}
                  onCancel={() => setAdding(false)}
                  onAdd={(text, at) => {
                    onAddReminder(text, at);
                    setAdding(false);
                  }}
                />
              )}
            </div>
            <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close calendar">
              <X size={16} aria-hidden />
            </button>
          </div>
        </div>

        <div className="mt-4 grid min-h-0 flex-1 auto-rows-max gap-4 overflow-y-auto lg:auto-rows-auto lg:grid-cols-[17rem_minmax(0,1fr)] lg:overflow-hidden">
          {/* Left: month picker, checklist, deadlines */}
          <div className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:pr-1">
            <MiniMonth
              month={miniMonth}
              cursor={cursor}
              today={today}
              busy={busyDays}
              weekDays={view === "week" ? days : []}
              onMonth={(direction) => setMiniMonth(addMonths(miniMonth, direction))}
              onPick={select}
            />

            <section className="inset p-3.5" aria-label="Checklist">
              <PanelHeading eyebrow="My Calendar" title="Checklist" count={data.todos.filter((t) => t.status === "todo").length} />
              {checklist.length === 0 ? (
                <p className="text-xs text-muted">No to-dos yet. Add one from the dashboard.</p>
              ) : (
                <ul className="flex max-h-44 flex-col gap-1 overflow-y-auto">
                  {checklist.map((t) => {
                    const done = t.status === "done";
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          onClick={() => onToggleTodo(t.id, done ? "todo" : "done")}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-left text-sm hover:bg-surface"
                        >
                          <span
                            aria-hidden
                            className={`grid size-4.5 shrink-0 place-items-center rounded-full border-2 ${
                              done ? "border-accent-strong bg-accent text-accent-ink" : "border-muted"
                            }`}
                          >
                            {done && <span className="size-1.5 rounded-full bg-current" />}
                          </span>
                          <span className={`min-w-0 flex-1 truncate ${done ? "text-muted line-through" : ""}`}>{t.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="inset p-3.5" aria-label="Detected deadlines">
              <PanelHeading eyebrow="Other Calendar" title="Deadlines" count={data.deadlines.length} />
              {data.deadlines.length === 0 ? (
                <p className="text-xs text-muted">No detected deadlines. They appear after a sync.</p>
              ) : (
                <ul className="flex max-h-44 flex-col gap-1 overflow-y-auto">
                  {data.deadlines.map((d) => (
                    <li key={d.id} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{d.title}</span>
                        {d.dueAt && (
                          <span className="block text-xs text-muted">
                            {labelDay(zoned(new Date(d.dueAt).getTime(), tz).day, { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        className="btn btn-quiet btn-icon !p-1.5"
                        onClick={() => onMoveToTodo(d.id)}
                        aria-label={`Move "${d.title}" to To-Do`}
                        title="Move to To-Do"
                      >
                        <ListPlus size={15} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right: the range */}
          <section className="inset flex h-[34rem] min-h-[26rem] min-w-0 flex-col p-3 sm:p-4 lg:h-auto" aria-label={`Calendar, ${title}`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-base font-bold sm:text-lg" aria-live="polite">
                {title}
              </h3>
              <div className="flex items-center gap-1.5">
                <button type="button" className="btn btn-icon !p-1.5" onClick={() => step(-1)} aria-label="Previous">
                  <ChevronLeft size={16} aria-hidden />
                </button>
                <button type="button" className="btn !py-1" onClick={() => select(today)}>
                  Today
                </button>
                <button type="button" className="btn btn-icon !p-1.5" onClick={() => step(1)} aria-label="Next">
                  <ChevronRight size={16} aria-hidden />
                </button>
              </div>
            </div>

            {view === "month" ? (
              <MonthGrid
                days={days}
                cursor={cursor}
                today={today}
                tz={tz}
                entries={entries}
                selectedId={selectedId}
                onPick={(id) => setSelectedId(id)}
                onDay={(day) => {
                  select(day);
                  setView("day");
                }}
              />
            ) : (
              <TimeGrid
                key={`${view}-${cursor}`}
                days={days}
                today={today}
                now={now}
                tz={tz}
                entries={entries}
                selectedId={selectedId}
                onPick={(id) => setSelectedId(id)}
                onDay={(day) => {
                  select(day);
                  setView("day");
                }}
              />
            )}

            <div className="mt-3 min-h-11 text-sm" aria-live="polite">
              {selected ? (
                <div className={`${hueClass(hueFor(selected))} flex flex-wrap items-center gap-x-3 gap-y-2`}>
                  <span className="chip chip-hue">{selected.overdue ? "Overdue" : KIND_LABEL[selected.kind]}</span>
                  <span className="font-semibold">{selected.title}</span>
                  <span className="text-muted">
                    {labelDay(zoned(selected.at, tz).day, { weekday: "short", month: "short", day: "numeric" })} ·{" "}
                    {timeLabel(selected.at, tz)}
                    {selected.from ? ` · ${selected.from}` : ""}
                  </span>
                  <span className="ml-auto flex items-center gap-2">
                    {selected.kind === "reminder" && (
                      <button type="button" className="btn !py-1" onClick={() => { onDeleteReminder(selected.id); setSelectedId(null); }}>
                        <Trash2 size={14} aria-hidden />
                        Delete
                      </button>
                    )}
                    {selected.kind === "deadline" && (
                      <button type="button" className="btn btn-accent !py-1" onClick={() => { onMoveToTodo(selected.id); setSelectedId(null); }}>
                        <ListPlus size={14} aria-hidden />
                        Move to To-Do
                      </button>
                    )}
                    {selected.kind === "todo" && (
                      <button type="button" className="btn btn-accent !py-1" onClick={() => { onToggleTodo(selected.id, "done"); setSelectedId(null); }}>
                        Mark done
                      </button>
                    )}
                    <button type="button" className="btn btn-quiet btn-icon !p-1.5" onClick={() => setSelectedId(null)} aria-label="Clear selection">
                      <X size={14} aria-hidden />
                    </button>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-muted">
                  {entries.length === 0
                    ? "Nothing scheduled yet. Add a reminder, or sync Gmail to find deadlines."
                    : "Click an item for details. Click a day's number to open that day."}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function timeLabel(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(ms));
}

function PanelHeading({ eyebrow, title, count }: { eyebrow: string; title: string; count: number }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-2">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h3 className="text-sm font-bold">{title}</h3>
      </div>
      <span className="chip">{count}</span>
    </div>
  );
}

// ── Small month picker ───────────────────────────────────────────────────

function MiniMonth({
  month,
  cursor,
  today,
  busy,
  weekDays,
  onMonth,
  onPick,
}: {
  month: DayKey;
  cursor: DayKey;
  today: DayKey;
  busy: Set<DayKey>;
  weekDays: DayKey[];
  onMonth: (direction: 1 | -1) => void;
  onPick: (day: DayKey) => void;
}) {
  const days = monthGrid(month);
  const week = new Set(weekDays);
  return (
    <section className="inset cal-tint p-3.5" aria-label="Month picker">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-bold">{labelDay(month, { month: "long", year: "numeric" })}</h3>
        <div className="flex gap-1">
          <button type="button" className="btn btn-icon !p-1" onClick={() => onMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={14} aria-hidden />
          </button>
          <button type="button" className="btn btn-icon !p-1" onClick={() => onMonth(1)} aria-label="Next month">
            <ChevronRight size={14} aria-hidden />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[0.6875rem] font-bold text-muted" aria-hidden>
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map((day) => {
          const isSelected = day === cursor;
          const inMonth = sameMonth(day, month);
          const inWeek = week.has(day) && !isSelected;
          const shape = isSelected
            ? "cal-lime rounded-full"
            : inWeek
              ? "bg-[color-mix(in_srgb,var(--accent)_22%,transparent)]"
              : day === today
                ? "rounded-full ring-2 ring-accent-strong ring-inset"
                : "rounded-full hover:bg-surface";
          return (
            <button
              key={day}
              type="button"
              onClick={() => onPick(day)}
              aria-label={labelDay(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) + (busy.has(day) ? ", has items" : "")}
              aria-pressed={isSelected}
              aria-current={day === today ? "date" : undefined}
              className={`relative grid h-8 cursor-pointer place-items-center text-xs font-semibold ${shape} ${
                inMonth ? "" : "opacity-45"
              }`}
            >
              {Number(day.slice(8))}
              {busy.has(day) && <span aria-hidden className="absolute bottom-0.5 size-1 rounded-full bg-current opacity-70" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ── Day and week: hours down the side ────────────────────────────────────

function TimeGrid({
  days,
  today,
  now,
  tz,
  entries,
  selectedId,
  onPick,
  onDay,
}: {
  days: DayKey[];
  today: DayKey;
  now: number;
  tz: string;
  entries: CalEntry[];
  selectedId: string | null;
  onPick: (id: string) => void;
  onDay: (day: DayKey) => void;
}) {
  const columns = useMemo(() => days.map((day) => layoutDay(entries, day, tz)), [days, entries, tz]);
  const all = columns.flat();
  const minutes = all.map((p) => p.minutes);
  const startHour = Math.min(8, minutes.length ? Math.floor(Math.min(...minutes) / 60) : 8);
  const endHour = Math.min(24, Math.max(19, minutes.length ? Math.ceil((Math.max(...minutes) + VISUAL_MINUTES) / 60) : 19));
  const height = (endHour - startHour) * HOUR_H;
  const template = { gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` };
  const nowZ = zoned(now, tz);

  // Open scrolled to the first item (or to the current time on today), not to the small hours.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const focus = minutes.length ? Math.min(...minutes) : days.includes(today) ? nowZ.minutes : 9 * 60;
    scroller.current?.scrollTo({ top: Math.max(0, ((focus - startHour * 60) / 60 - 1) * HOUR_H) });
    // Runs once per mount: the grid is re-keyed when the view or date changes, so it does not
    // re-scroll on every minute tick.
  }, []); // eslint-disable-line

  const lines = {
    backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_H - 1}px, color-mix(in srgb, var(--ink) 14%, transparent) ${HOUR_H - 1}px, color-mix(in srgb, var(--ink) 14%, transparent) ${HOUR_H}px)`,
  };

  return (
    <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto rounded-xl">
      <div className="sticky top-0 z-10 grid bg-inset" style={template}>
        <span aria-hidden />
        {days.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => onDay(day)}
            aria-label={`Open ${labelDay(day, { weekday: "long", month: "long", day: "numeric" })}`}
            className="cursor-pointer border-b border-line/60 py-1.5 text-center hover:bg-surface/60"
          >
            <span className="block text-[0.6875rem] font-bold tracking-wide text-muted uppercase">{labelDay(day, { weekday: "short" })}</span>
            <span
              className={`mx-auto mt-0.5 grid size-8 place-items-center rounded-full text-base font-bold ${
                day === today ? "bg-accent text-accent-ink" : ""
              }`}
            >
              {Number(day.slice(8))}
            </span>
          </button>
        ))}
      </div>

      <div className="grid" style={template}>
        <div className="relative" style={{ height }} aria-hidden>
          {Array.from({ length: endHour - startHour }, (_, i) => (
            <span key={i} className="absolute right-2 -translate-y-1/2 text-[0.6875rem] font-semibold text-muted" style={{ top: i * HOUR_H + (i === 0 ? 8 : 0) }}>
              {hourLabel(startHour + i)}
            </span>
          ))}
        </div>
        {days.map((day, i) => (
          <div
            key={day}
            className={`relative border-l border-line/50 ${day === today ? "bg-[color-mix(in_srgb,var(--accent)_9%,transparent)]" : ""}`}
            style={{ height, ...lines }}
          >
            {day === today && nowZ.minutes >= startHour * 60 && nowZ.minutes < endHour * 60 && (
              <div className="pointer-events-none absolute right-0 left-0 z-[5] h-px bg-ink/55" style={{ top: ((nowZ.minutes - startHour * 60) / 60) * HOUR_H }} aria-hidden>
                <span className="absolute -top-[3px] -left-1 size-2 rounded-full bg-ink" />
              </div>
            )}
            {columns[i].map((p) => (
              <EventBlock key={p.id} p={p} startHour={startHour} tz={tz} selected={p.id === selectedId} onPick={onPick} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function EventBlock({ p, startHour, tz, selected, onPick }: { p: Placed; startHour: number; tz: string; selected: boolean; onPick: (id: string) => void }) {
  const time = timeLabel(p.at, tz);
  const hue = hueFor(p);
  return (
    <button
      type="button"
      onClick={() => onPick(p.id)}
      aria-pressed={selected}
      aria-label={`${p.overdue ? "Overdue" : KIND_LABEL[p.kind]}: ${p.title}, ${time}`}
      title={`${p.title} · ${time}`}
      className={`${hueClass(hue)} absolute z-[6] cursor-pointer overflow-hidden rounded-xl px-2 py-1 text-left text-[0.6875rem] leading-tight shadow-[0_3px_8px_-3px_rgba(10,25,40,0.5)] transition-transform hover:z-[7] hover:-translate-y-px ${
        selected ? "ring-2 ring-ink ring-offset-1 ring-offset-transparent" : ""
      } ${p.kind === "reminder" && p.at < Date.now() ? "opacity-70" : ""}`}
      style={{
        ...BLOCK_STYLE,
        top: ((p.minutes - startHour * 60) / 60) * HOUR_H + 1,
        height: (VISUAL_MINUTES / 60) * HOUR_H - 3,
        left: `calc(${(p.lane / p.lanes) * 100}% + 2px)`,
        width: `calc(${100 / p.lanes}% - 4px)`,
      }}
    >
      {/* Side by side with others there is no room for both lines: show more of the title. */}
      <span className={`block font-bold ${p.lanes > 1 ? "line-clamp-3 break-words" : "truncate"}`}>{p.title}</span>
      {p.lanes === 1 && <span className="block truncate opacity-80">{time}</span>}
    </button>
  );
}

// ── Month: a grid of days with chips ─────────────────────────────────────

function MonthGrid({
  days,
  cursor,
  today,
  tz,
  entries,
  selectedId,
  onPick,
  onDay,
}: {
  days: DayKey[];
  cursor: DayKey;
  today: DayKey;
  tz: string;
  entries: CalEntry[];
  selectedId: string | null;
  onPick: (id: string) => void;
  onDay: (day: DayKey) => void;
}) {
  const byDay = useMemo(() => {
    const map = new Map<DayKey, CalEntry[]>();
    for (const e of entries) {
      const day = zoned(e.at, tz).day;
      map.set(day, [...(map.get(day) ?? []), e]);
    }
    return map;
  }, [entries, tz]);
  const MAX = 3;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-xl">
      <div className="grid grid-cols-7 border-b border-line/60 pb-1 text-center text-[0.6875rem] font-bold tracking-wide text-muted uppercase" aria-hidden>
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid flex-1 grid-cols-7" style={{ gridAutoRows: "minmax(5.5rem, 1fr)" }}>
        {days.map((day) => {
          const items = byDay.get(day) ?? [];
          return (
            <div key={day} className={`min-w-0 border-r border-b border-line/40 p-1 ${sameMonth(day, cursor) ? "" : "opacity-50"}`}>
              <button
                type="button"
                onClick={() => onDay(day)}
                aria-label={`Open ${labelDay(day, { weekday: "long", month: "long", day: "numeric" })}${items.length ? `, ${items.length} item${items.length === 1 ? "" : "s"}` : ""}`}
                className={`mb-0.5 grid size-6 cursor-pointer place-items-center rounded-full text-xs font-bold hover:bg-surface ${
                  day === today ? "bg-accent text-accent-ink hover:bg-accent" : ""
                }`}
              >
                {Number(day.slice(8))}
              </button>
              <ul className="flex flex-col gap-0.5">
                {items.slice(0, MAX).map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => onPick(e.id)}
                      aria-pressed={e.id === selectedId}
                      title={`${e.title} · ${timeLabel(e.at, tz)}`}
                      className={`${hueClass(hueFor(e))} block w-full cursor-pointer truncate rounded-md px-1.5 py-0.5 text-left text-[0.6875rem] font-semibold ${
                        e.id === selectedId ? "ring-2 ring-ink" : ""
                      }`}
                      style={BLOCK_STYLE}
                    >
                      {e.title}
                    </button>
                  </li>
                ))}
              </ul>
              {items.length > MAX && (
                <button type="button" onClick={() => onDay(day)} className="mt-0.5 cursor-pointer px-1 text-[0.6875rem] font-semibold text-accent-text hover:underline">
                  +{items.length - MAX} more
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Add a reminder ───────────────────────────────────────────────────────

/** Value for <input type="datetime-local"> on `day`: 9:00, or the next whole hour if `day` is today. */
function defaultWhen(day: DayKey, today: DayKey): string {
  if (day === today) {
    const d = new Date(Date.now() + 60 * 60_000);
    d.setMinutes(0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  }
  return `${day}T09:00`;
}

function AddReminderForm({ day, today, onAdd, onCancel }: { day: DayKey; today: DayKey; onAdd: (title: string, atIso: string) => void; onCancel: () => void }) {
  const [text, setText] = useState("");
  const [when, setWhen] = useState(() => defaultWhen(day, today));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const at = new Date(when); // datetime-local is read in the browser's timezone, as in the reminders card
    if (!text.trim() || Number.isNaN(at.getTime())) return;
    onAdd(text.trim(), at.toISOString());
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault(); // so the dialog stays open: this closes only the form
          onCancel();
        }
      }}
      className="card absolute top-full right-0 z-30 mt-2 flex w-72 flex-col gap-2 p-3"
      aria-label="New reminder"
    >
      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Remind me to…" aria-label="Reminder text" maxLength={200} className="field" />
      <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Reminder time" className="field" />
      <button type="submit" className="btn btn-accent" disabled={!text.trim() || !when}>
        Add reminder
      </button>
    </form>
  );
}
