"use client";

import { Search, Smile } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { EMOJI_GROUPS, pushRecent, searchEmoji, STICKERS, stickerText, type Sticker } from "@/lib/emoji";
import { hueClass } from "@/lib/hues";

const RECENT_KEY = "si-emoji-recent";
const PANEL_WIDTH = 304;
const PANEL_HEIGHT = 410; // the tallest the panel gets (Emoji tab with its category row)
const EMOJI_COLUMNS = 8;
const STICKER_COLUMNS = 2;
const FOCUSABLE = "button:not([disabled]), input, [tabindex]:not([tabindex='-1'])";

type Tab = "emoji" | "stickers";

/** Arrow-key movement through a grid of buttons that share one tab stop. */
function moveInGrid(e: KeyboardEvent<HTMLElement>, columns: number) {
  const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
  const cells = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-cell]")];
  const at = cells.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  let next = -1;
  if (e.key in steps) next = at + steps[e.key];
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = cells.length - 1;
  else return;
  e.preventDefault();
  cells[Math.min(Math.max(next, 0), cells.length - 1)]?.focus();
}

function StickerButton({ sticker, index, onPick }: { sticker: Sticker; index: number; onPick: (s: Sticker) => void }) {
  return (
    <button
      type="button"
      data-cell
      tabIndex={index === 0 ? 0 : -1}
      onClick={() => onPick(sticker)}
      title={`Add "${stickerText(sticker).trim()}"`}
      className={`${hueClass(sticker.hue)} flex items-center gap-2 rounded-2xl border-2 border-white/80 px-2.5 py-2 text-left text-xs font-extrabold tracking-wide shadow-md transition-transform hover:scale-[1.04] focus-visible:scale-[1.04] ${
        index % 2 === 0 ? "-rotate-1" : "rotate-1"
      }`}
      style={{ background: "var(--hue-soft)", color: "var(--hue-text)", borderColor: "var(--hue-line)" }}
    >
      <span className="text-xl leading-none" aria-hidden>
        {sticker.emoji}
      </span>
      <span className="min-w-0 leading-tight">{sticker.label}</span>
    </button>
  );
}

/**
 * A button that opens a small panel of emoji and stickers. It does not know about any text box:
 * `onInsert` receives the text to add and says whether it fit. After a sticker, or when the panel
 * is dismissed with Escape, focus goes back to `getField()` (or the button).
 */
export function EmojiPicker({
  onInsert,
  getField,
  label = "Add an emoji or sticker",
  className = "btn btn-quiet btn-icon",
}: {
  onInsert: (text: string) => boolean;
  getField?: () => HTMLElement | null;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("emoji");
  const [group, setGroup] = useState(EMOJI_GROUPS[0].id);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; maxHeight: number } | null>(null);

  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const titleId = useId();

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
      if (Array.isArray(saved)) setRecent(saved.filter((c): c is string => typeof c === "string").slice(0, 16));
    } catch {
      /* private mode or bad data: start with no recents */
    }
  }, []);

  /**
   * Place the panel under the button, or above it when there is no room below. Above, it hangs from its
   * bottom edge so it never covers the button whatever height the current tab has.
   */
  const place = useCallback(() => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 16);
    const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
    const roomBelow = window.innerHeight - rect.bottom;
    const below = roomBelow >= PANEL_HEIGHT + 14 || roomBelow >= rect.top;
    const room = Math.max(160, (below ? roomBelow : rect.top) - 14);
    setPos({
      ...(below ? { top: rect.bottom + 6 } : { bottom: window.innerHeight - rect.top + 6 }),
      left,
      width,
      maxHeight: room,
    });
  }, []);

  const close = useCallback(
    (focus: "field" | "trigger" | "none") => {
      setOpen(false);
      setQuery("");
      setStatus("");
      if (focus === "none") return;
      // Wait a frame so the panel's own focus handling has finished.
      requestAnimationFrame(() => ((focus === "field" ? getField?.() : null) ?? trigger.current)?.focus());
    },
    [getField],
  );

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  // Click outside closes; focus lands in the search box when the panel opens.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) close("none");
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, close]);
  useEffect(() => {
    if (open && tab === "emoji") search.current?.focus();
  }, [open, tab, pos !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const insert = (text: string): boolean => {
    const ok = onInsert(text);
    setStatus(ok ? `Added ${text.trim()}` : "No room left in this box.");
    return ok;
  };
  const pickEmoji = (char: string) => {
    if (!insert(char)) return;
    const next = pushRecent(recent, char);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* not saved: it still went into the text */
    }
  };
  const pickSticker = (sticker: Sticker) => {
    if (insert(stickerText(sticker))) close("field");
  };

  const onPanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      // Only the picker closes. A dialog around it must not also see this Escape.
      e.preventDefault();
      e.stopPropagation();
      close("field");
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  const searching = query.trim().length > 0;
  const results = useMemo(() => searchEmoji(query), [query]);
  const shown = searching
    ? results
    : group === "recent"
      ? recent.map((char) => ({ char, words: "" }))
      : (EMOJI_GROUPS.find((g) => g.id === group)?.emojis ?? []);
  const groupTabs = [
    ...(recent.length > 0 ? [{ id: "recent", label: "Recent", icon: "🕘" }] : []),
    ...EMOJI_GROUPS.map((g) => ({ id: g.id, label: g.label, icon: g.icon })),
  ];

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Emoji and stickers"
        onClick={() => (open ? close("none") : setOpen(true))}
      >
        <Smile size={16} aria-hidden />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-labelledby={titleId}
            onKeyDown={onPanelKeyDown}
            className="fixed z-[60] flex flex-col gap-2 overflow-y-auto rounded-2xl border border-line p-2.5 text-ink"
            style={{
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              background: "linear-gradient(145deg, var(--surface-top), var(--surface-bottom))",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <h2 id={titleId} className="sr-only">
              Emoji and stickers
            </h2>
            <div role="radiogroup" aria-label="What to add" className="segmented self-start">
              {(["emoji", "stickers"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={tab === value}
                  onClick={() => setTab(value)}
                >
                  {value === "emoji" ? "Emoji" : "Stickers"}
                </button>
              ))}
            </div>

            {tab === "emoji" ? (
              <>
                <label className="field flex items-center gap-2 !py-1.5">
                  <Search size={14} aria-hidden className="shrink-0 text-muted" />
                  <input
                    ref={search}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search emoji"
                    aria-label="Search emoji"
                    className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
                  />
                </label>
                {!searching && (
                  <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Emoji categories">
                    {groupTabs.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGroup(g.id)}
                        aria-pressed={group === g.id}
                        aria-label={g.label}
                        title={g.label}
                        className={`grid size-8 shrink-0 place-items-center rounded-lg text-lg ${
                          group === g.id ? "bg-inset" : "hover:bg-inset"
                        }`}
                        style={group === g.id ? { boxShadow: "var(--shadow-pressed)" } : undefined}
                      >
                        {g.icon}
                      </button>
                    ))}
                  </div>
                )}
                <div className="h-56 overflow-y-auto pr-0.5" onKeyDown={(e) => moveInGrid(e, EMOJI_COLUMNS)}>
                  {shown.length === 0 ? (
                    <p className="px-2 py-6 text-center text-sm text-muted">
                      {searching ? `No emoji match "${query.trim()}".` : "Nothing here yet."}
                    </p>
                  ) : (
                    <div className="grid grid-cols-8 gap-0.5">
                      {shown.map((e, i) => (
                        <button
                          key={e.char}
                          type="button"
                          data-cell
                          tabIndex={i === 0 ? 0 : -1}
                          onClick={() => pickEmoji(e.char)}
                          title={e.words.split(" ")[0] || e.char}
                          aria-label={e.words.split(" ")[0] || e.char}
                          className="grid size-8 place-items-center rounded-lg text-xl leading-none hover:bg-inset focus-visible:bg-inset"
                        >
                          {e.char}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="h-[17.25rem] overflow-y-auto p-1" onKeyDown={(e) => moveInGrid(e, STICKER_COLUMNS)}>
                <div className="grid grid-cols-2 gap-2.5">
                  {STICKERS.map((s, i) => (
                    <StickerButton key={s.id} sticker={s} index={i} onPick={pickSticker} />
                  ))}
                </div>
              </div>
            )}

            <p className="min-h-4 text-xs text-muted" role="status" aria-live="polite">
              {status || (tab === "emoji" ? "Click an emoji to add it. Add as many as you like." : "A sticker is added as text, so it works in email too.")}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
