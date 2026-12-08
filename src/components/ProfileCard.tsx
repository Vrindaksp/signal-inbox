"use client";

import { useEffect, useState } from "react";
import type { Profile } from "@/lib/types";
import { Toggle } from "./ui";

type Patch = Partial<Pick<Profile, "name" | "role" | "email" | "autoBriefing">>;

/** A text field that saves when you leave it (or press Enter), and only if it changed. */
function SaveOnBlur({
  value,
  onSave,
  className,
  ...rest
}: {
  value: string;
  onSave: (next: string) => void;
  className: string;
  placeholder: string;
  "aria-label": string;
  type?: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const next = draft.trim();
    if (next !== value) onSave(next);
    setDraft(next);
  };

  return (
    <input
      {...rest}
      className={className}
      value={draft}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export function ProfileCard({ profile, onChange }: { profile: Profile; onChange: (patch: Patch) => void }) {
  const initial = (profile.name.trim()[0] ?? "?").toUpperCase();

  return (
    <section className="card p-5" aria-label="Profile">
      <div className="flex items-center gap-3">
        <div aria-hidden className="tile-icon !h-12 !w-12 text-lg font-bold">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <SaveOnBlur
            aria-label="Your name"
            placeholder="Your name"
            value={profile.name}
            onSave={(name) => onChange({ name })}
            className="block w-full truncate rounded-md bg-transparent text-base font-semibold outline-offset-4 placeholder:font-normal placeholder:text-muted"
          />
          <SaveOnBlur
            aria-label="Your role"
            placeholder="Your role"
            value={profile.role}
            onSave={(role) => onChange({ role })}
            className="block w-full truncate rounded-md bg-transparent text-sm text-muted outline-offset-4 placeholder:text-muted"
          />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="min-w-0">
          <p className="text-sm font-medium">Daily voice overview</p>
          <p className="text-xs text-muted">Opens once a day and reads out your day</p>
        </div>
        <Toggle
          label="Open the voice overview once a day"
          checked={profile.autoBriefing}
          onChange={(autoBriefing) => onChange({ autoBriefing })}
        />
      </div>

      <label className="mt-4 block">
        <span className="eyebrow">Digest email</span>
        <SaveOnBlur
          aria-label="Digest email address"
          type="email"
          placeholder="you@example.com"
          value={profile.email ?? ""}
          onSave={(email) => onChange({ email })}
          className="field mt-1.5"
        />
      </label>
    </section>
  );
}
