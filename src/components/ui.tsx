"use client";

import { CircleAlert, CircleCheck, Moon, Sun, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { hueClass, type Hue } from "@/lib/hues";
import type { Theme } from "@/lib/types";

/** A labelled on/off switch: an inset track with a raised thumb. */
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition-colors ${
        checked ? "border-accent-strong bg-accent" : "border-line bg-inset"
      }`}
      style={{ boxShadow: "var(--shadow-pressed)" }}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5.5 w-5.5 rounded-full border border-line transition-transform ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
        style={{
          background: "linear-gradient(180deg, var(--surface-top), var(--surface-bottom))",
          boxShadow: "var(--shadow-raised)",
        }}
      />
    </button>
  );
}

/** Alabaster / Slate as a segmented control. */
export function ThemeSwitch({ theme, onChange }: { theme: Theme; onChange: (next: Theme) => void }) {
  const options: { value: Theme; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Alabaster", Icon: Sun },
    { value: "dark", label: "Slate", Icon: Moon },
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="segmented shrink-0">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={`${label} theme`}
          title={`${label} (${value})`}
          onClick={() => theme !== value && onChange(value)}
        >
          <Icon size={15} aria-hidden />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Card header: a title with an optional icon tile, count and trailing action, in an optional hue. */
export function CardHeader({
  title,
  count,
  action,
  icon: Icon,
  hue,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  icon?: LucideIcon;
  hue?: Hue;
}) {
  return (
    <div className={`mb-3.5 flex items-center justify-between gap-2 ${hue ? hueClass(hue) : ""}`}>
      <h2 className="flex items-center gap-2.5 text-sm font-semibold">
        {Icon && (
          <span className="tile-soft size-8" aria-hidden>
            <Icon size={16} />
          </span>
        )}
        {title}
        {count !== undefined && <span className={`chip ${hue ? "chip-hue" : ""}`}>{count}</span>}
      </h2>
      {action}
    </div>
  );
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="px-1 py-3 text-sm text-muted">{children}</p>;
}

/** Transient message: a soft mint (ok) or red (problem) pill at the bottom of the screen. */
export function Toast({ message, tone }: { message: string; tone: "info" | "error" }) {
  const error = tone === "error";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 left-1/2 z-50 flex max-w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 items-start gap-2.5 rounded-3xl border px-4 py-3 text-sm font-medium ${
        error ? "text-danger" : "text-ink"
      }`}
      style={{
        background: error
          ? "color-mix(in srgb, var(--danger) 14%, var(--surface-top))"
          : "color-mix(in srgb, var(--accent) 32%, var(--surface-top))",
        borderColor: error
          ? "color-mix(in srgb, var(--danger) 45%, transparent)"
          : "color-mix(in srgb, var(--accent-strong) 60%, transparent)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      {error ? (
        <CircleAlert size={18} aria-hidden className="mt-px shrink-0" />
      ) : (
        <CircleCheck size={18} aria-hidden className="mt-px shrink-0 text-accent-text" />
      )}
      <span>{message}</span>
    </div>
  );
}
