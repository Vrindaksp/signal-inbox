"use client";

import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { HIT_LABELS, searchAll, type HitKind, type SearchHit } from "@/lib/search";
import type { DashboardData } from "@/lib/types";

const KIND_ORDER: HitKind[] = ["bucket", "deadline", "todo", "reminder", "note"];

/** Instant search across buckets, deadlines, to-dos, reminders and notes. */
export function SearchBar({
  data,
  onPick,
}: {
  data: DashboardData;
  onPick: (hit: SearchHit) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => searchAll(query, data), [query, data]);
  const showResults = open && query.trim().length > 0;

  // Press "/" anywhere to jump to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pick = (hit: SearchHit) => {
    setOpen(false);
    setQuery("");
    input.current?.blur();
    onPick(hit);
  };

  return (
    <div
      className="relative"
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="field flex items-center gap-2.5 !py-2.5">
        <Search size={17} aria-hidden className="shrink-0 text-muted" />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setQuery("");
              input.current?.blur();
            }
            if (e.key === "Enter" && hits[0]) pick(hits[0]);
          }}
          placeholder="Search everything"
          aria-label="Search buckets, deadlines, to-dos, reminders and notes"
          title="Searches buckets, deadlines, to-dos, reminders and notes"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            className="btn-quiet btn btn-icon !p-1"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
          >
            <X size={15} aria-hidden />
          </button>
        ) : (
          <kbd className="chip hidden font-sans sm:inline-flex" aria-hidden>
            /
          </kbd>
        )}
      </div>

      {showResults && (
        <div
          className="card absolute inset-x-0 top-full z-30 mt-2 max-h-96 overflow-y-auto p-2"
          // Keep focus in the input so a click registers before the blur closes the list.
          onMouseDown={(e) => e.preventDefault()}
        >
          {hits.length === 0 ? (
            <p className="px-3 py-3 text-sm text-muted">Nothing matches &ldquo;{query.trim()}&rdquo;.</p>
          ) : (
            KIND_ORDER.map((kind) => {
              const group = hits.filter((h) => h.kind === kind);
              if (group.length === 0) return null;
              return (
                <div key={kind} className="py-1">
                  <p className="eyebrow px-3 pt-1 pb-1">{HIT_LABELS[kind]}</p>
                  {group.map((hit) => (
                    <button
                      key={`${hit.kind}-${hit.id}`}
                      type="button"
                      onClick={() => pick(hit)}
                      className="flex w-full cursor-pointer flex-col rounded-xl px-3 py-2 text-left hover:bg-inset focus-visible:bg-inset"
                    >
                      <span className="truncate text-sm font-medium">{hit.title}</span>
                      {hit.detail && <span className="truncate text-xs text-muted">{hit.detail}</span>}
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
