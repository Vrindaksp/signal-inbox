"use client";

import { Check, ListChecks, Plus, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useTextInsert } from "@/hooks/useTextInsert";
import { formatWhen } from "@/lib/format";
import type { ActionItem } from "@/lib/types";
import { EmojiPicker } from "./EmojiPicker";
import { CardHeader, EmptyHint } from "./ui";

export function TodoCard({
  todos,
  onAdd,
  onToggle,
  onDelete,
}: {
  todos: ActionItem[];
  onAdd: (title: string) => void;
  onToggle: (id: string, status: "todo" | "done") => void;
  onDelete: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const insert = useTextInsert(field, title, setTitle, 200);
  const openCount = todos.filter((t) => t.status === "todo").length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = title.trim();
    if (!next) return;
    onAdd(next);
    setTitle("");
  };

  return (
    <section className="card card-wash hue hue-teal p-5" aria-label="To-do list">
      <CardHeader title="To-Do" count={openCount} icon={ListChecks} hue="teal" />

      <form onSubmit={submit} className="flex gap-2">
        <input
          ref={field}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task"
          aria-label="New task"
          maxLength={200}
          className="field"
        />
        <EmojiPicker onInsert={insert} getField={() => field.current} label="Add an emoji or sticker to the task" className="btn btn-quiet btn-icon shrink-0" />
        <button type="submit" className="btn btn-icon shrink-0" disabled={!title.trim()} aria-label="Add task">
          <Plus size={17} aria-hidden />
        </button>
      </form>

      {todos.length === 0 ? (
        <EmptyHint>Nothing to do. Add a task, or move a detected deadline here.</EmptyHint>
      ) : (
        <ul className="mt-3 flex max-h-80 flex-col gap-1 overflow-y-auto">
          {todos.map((todo) => {
            const done = todo.status === "done";
            return (
              <li
                key={todo.id}
                id={`item-${todo.id}`}
                className="group flex items-start gap-2.5 rounded-xl px-1.5 py-1.5 hover:bg-inset"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  aria-label={`${done ? "Reopen" : "Complete"}: ${todo.title}`}
                  onClick={() => onToggle(todo.id, done ? "todo" : "done")}
                  className={`mt-0.5 grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors ${
                    done ? "border-accent-strong bg-accent text-accent-ink" : "border-muted bg-inset"
                  }`}
                >
                  {done && <Check size={12} strokeWidth={3} aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm leading-snug ${done ? "text-muted line-through" : ""}`}>{todo.title}</p>
                  {todo.dueAt && !done && (
                    <p className="mt-0.5 text-xs text-muted">Due {formatWhen(todo.dueAt)}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(todo.id)}
                  aria-label={`Delete task: ${todo.title}`}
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
