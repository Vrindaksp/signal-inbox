"use client";

import { ChevronRight, EyeOff, ExternalLink, Hourglass, ListPlus } from "lucide-react";
import { useMemo } from "react";
import { gmailMessageUrl, groupAging, HEADS_UP_DAYS, senderLabel, WEEK_DAYS, type AgingEntry } from "@/lib/aging";
import { oneLine } from "@/lib/format";
import { hueClass } from "@/lib/hues";
import { BUCKET_LABELS, type Profile, type WatchedEmail } from "@/lib/types";
import { CardHeader, EmptyHint } from "./ui";

function Row({
  entry,
  profile,
  onToDo,
  onHide,
}: {
  entry: AgingEntry;
  profile: Profile;
  onToDo: (title: string) => void;
  onHide: (id: string) => void;
}) {
  const { email, state } = entry;
  // Red on the 7th day and after, a calmer blue while there is still time.
  const tone = state.kind === "soon" ? `chip-hue ${hueClass("periwinkle")}` : "chip-danger";
  const arrived = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: profile.timezone }).format(
    new Date(email.receivedAt),
  );
  return (
    <li className="inset flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-snug font-semibold" title={email.subject}>
          {email.subject}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`chip ${tone}`}>{state.label}</span>
          <span className="min-w-0 truncate text-xs text-muted">
            {senderLabel(email.from)} · {BUCKET_LABELS[email.bucket]} · arrived {arrived}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <a
          className="btn"
          href={gmailMessageUrl(profile.googleEmail, email.id)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open "${email.subject}" in Gmail`}
        >
          <ExternalLink size={14} aria-hidden />
          Open
        </a>
        <button
          type="button"
          className="btn btn-icon"
          onClick={() => onToDo(oneLine(`Follow up on: ${email.subject}`, 120))}
          aria-label={`Add "${email.subject}" to your to-do list`}
          title="Add to your to-do list"
        >
          <ListPlus size={16} aria-hidden />
        </button>
        <button
          type="button"
          className="btn btn-quiet btn-icon"
          onClick={() => onHide(email.id)}
          aria-label={`Stop reminding me about "${email.subject}"`}
          title="Stop reminding me about this one"
        >
          <EyeOff size={16} aria-hidden />
        </button>
      </div>
    </li>
  );
}

/**
 * Unread Priority, My Team and HR mail that is about to be a week old, or already is. The days are
 * calendar days in the person's time zone, worked out here from when Gmail received each email, so
 * "tomorrow" stays right between syncs.
 */
export function AgingCard({
  watched,
  profile,
  onToDo,
  onHide,
}: {
  watched: WatchedEmail[];
  profile: Profile;
  onToDo: (title: string) => void;
  onHide: (id: string) => void;
}) {
  const { upcoming, over } = useMemo(() => groupAging(watched, new Date(), profile.timezone), [watched, profile.timezone]);
  const rowProps = { profile, onToDo, onHide };

  return (
    <section className="card card-wash hue hue-lagoon p-5" aria-label="Email turning a week old">
      <CardHeader title="Turning a week old" count={upcoming.length} icon={Hourglass} hue="lagoon" />

      {upcoming.length === 0 && over.length === 0 ? (
        <EmptyHint>
          Nothing is close to a week old.
          {watched.length > 0
            ? ` You have ${watched.length} newer unread email${watched.length === 1 ? "" : "s"} that will show here from day ${WEEK_DAYS - HEADS_UP_DAYS}.`
            : ` Unread Priority, My Team and HR mail shows up here from day ${WEEK_DAYS - HEADS_UP_DAYS}.`}
        </EmptyHint>
      ) : (
        <>
          {upcoming.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {upcoming.map((entry) => (
                <Row key={entry.email.id} entry={entry} {...rowProps} />
              ))}
            </ul>
          )}
          {over.length > 0 && (
            <details className="group mt-3" open={upcoming.length === 0}>
              <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-xs font-semibold text-accent-text select-none [&::-webkit-details-marker]:hidden">
                <ChevronRight size={13} aria-hidden className="transition-transform group-open:rotate-90" />
                Already over a week ({over.length})
              </summary>
              <ul className="mt-2.5 flex flex-col gap-2.5">
                {over.map((entry) => (
                  <Row key={entry.email.id} entry={entry} {...rowProps} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <p className="mt-3 text-xs text-muted">
        Unread Priority, My Team and HR emails from your last sync. Read one in Gmail, or hide it here, and the
        reminder stops.
      </p>
    </section>
  );
}
