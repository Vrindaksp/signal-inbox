"use client";

import { useEffect, useRef } from "react";

interface Shortcuts {
  /** 1 to 8: index into the bucket list. */
  onBucket: (index: number) => void;
  /** B: speak or stop the briefing. */
  onBriefing: () => void;
  /** C: open the calendar. */
  onCalendar: () => void;
  /** T: open the email templates. */
  onTemplates: () => void;
  /** ?: open the "How it works" panel. */
  onHelp: () => void;
}

/** True when the key press is meant for a field, a dialog or the browser, not for us. */
function ignoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || Boolean(target.closest("input, textarea, select, [role='dialog'], [role='menu']"));
}

/** Single-key shortcuts for the dashboard. Never fires while you are typing or with Ctrl/Cmd/Alt held. */
export function useShortcuts(handlers: Shortcuts) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || ignoreTarget(e.target)) return;
      if (/^[1-8]$/.test(e.key)) {
        latest.current.onBucket(Number(e.key) - 1);
      } else if (e.key === "b" || e.key === "B") {
        latest.current.onBriefing();
      } else if (e.key === "c" || e.key === "C") {
        latest.current.onCalendar();
      } else if (e.key === "t" || e.key === "T") {
        latest.current.onTemplates();
      } else if (e.key === "?") {
        e.preventDefault();
        latest.current.onHelp();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
