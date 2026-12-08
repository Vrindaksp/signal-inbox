"use client";

import { StickyNote, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTextInsert } from "@/hooks/useTextInsert";
import { formatRelative } from "@/lib/format";
import type { Note } from "@/lib/types";
import { EmojiPicker } from "./EmojiPicker";
import { CardHeader, EmptyHint } from "./ui";

export function NotesCard({
  notes,
  onAdd,
  onDelete,
}: {
  notes: Note[];
  onAdd: (content: string) => void;
  onDelete: (id: string) => void;
}) {
  const [content, setContent] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const insert = useTextInsert(field, content, setContent, 2000);

  const save = () => {
    const next = content.trim();
    if (!next) return;
    onAdd(next);
    setContent("");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
  };

  // Enter saves; Shift+Enter inserts a new line.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      save();
    }
  };

  return (
    <section className="card card-wash hue hue-periwinkle p-5" aria-label="Quick notes">
      <CardHeader title="Quick Notes" count={notes.length} icon={StickyNote} hue="periwinkle" />

      <form onSubmit={submit} className="flex flex-col gap-2">
        <textarea
          ref={field}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Jot something down"
          aria-label="New note"
          rows={2}
          maxLength={2000}
          className="field resize-none"
        />
        <div className="flex items-center justify-between gap-2">
          <EmojiPicker onInsert={insert} getField={() => field.current} label="Add an emoji or sticker to the note" />
          <button type="submit" className="btn" disabled={!content.trim()}>
            Save note
          </button>
        </div>
      </form>

      {notes.length === 0 ? (
        <EmptyHint>No notes yet.</EmptyHint>
      ) : (
        <ul className="mt-3 flex max-h-72 flex-col gap-2 overflow-y-auto">
          {notes.map((note) => (
            <li key={note.id} id={`item-${note.id}`} className="inset group rounded-xl p-3">
              <p className="text-sm leading-snug break-words whitespace-pre-wrap">{note.content}</p>
              <div className="mt-2 flex items-center justify-between text-xs text-muted">
                <span>{formatRelative(note.createdAt)}</span>
                <button
                  type="button"
                  onClick={() => onDelete(note.id)}
                  aria-label="Delete note"
                  className="cursor-pointer rounded-md p-1 opacity-60 transition-opacity group-hover:opacity-100 hover:text-danger focus-visible:opacity-100"
                >
                  <Trash2 size={14} aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
