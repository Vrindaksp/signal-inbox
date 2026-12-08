"use client";

import { Bot, Cpu, Keyboard, PlayCircle, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useDialog } from "@/hooks/useDialog";
import type { Profile } from "@/lib/types";

const SHORTCUTS: { keys: string; does: string }[] = [
  { keys: "1 – 8", does: "Open a bucket (Priority, My Team, HR, Unread, Newsletter, Social, Promotional, Spam)" },
  { keys: "B", does: "Play or stop the spoken briefing" },
  { keys: "C", does: "Open the calendar" },
  { keys: "T", does: "Open the email templates" },
  { keys: "?", does: "Open this panel" },
  { keys: "Esc", does: "Close this panel or a menu" },
];

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <span className="tile-soft hue hue-teal size-7 rounded-lg" aria-hidden>
          {icon}
        </span>
        {title}
      </h3>
      <div className="space-y-2 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-accent-text">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * "How it works": a slide-over that says what Gemini does, what plain code does, what leaves
 * the machine, and what the app cannot see. A modal dialog (see useDialog).
 */
export function HowItWorks({
  open,
  onClose,
  profile,
  onTour,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  /** Close this panel and play the welcome tour. */
  onTour: () => void;
}) {
  const panel = useDialog(open, onClose);
  const titleId = useId();

  if (!open) return null;

  const scanned = profile.lastSyncScanned;
  return (
    <div className="fixed inset-0 z-40 flex justify-end" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-[#0b1620]/55" aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="navy panel-navy relative flex h-full w-full max-w-md flex-col !rounded-r-none outline-none sm:!rounded-l-[1.75rem]"
      >
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          <div>
            <p className="eyebrow">Signal Inbox</p>
            <h2 id={titleId} className="text-xl font-bold">
              How it works
            </h2>
          </div>
          <button type="button" className="btn btn-quiet btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-6">
          <button type="button" className="btn mb-5 w-full" onClick={onTour}>
            <PlayCircle size={16} aria-hidden /> Watch the 1-minute tour
          </button>

          <Section icon={<Bot size={15} />} title="What Gemini does">
            <List
              items={[
                "Reads the sender, subject, date and a short preview of each recent email.",
                "Sorts each email into one bucket and writes a one-line digest per bucket.",
                "Proposes work deadlines, each with the sentence in the email that justifies it.",
                "Answers questions you ask out loud or type, using only what is on this dashboard.",
              ]}
            />
          </Section>

          <Section icon={<Cpu size={15} />} title="What plain code does">
            <p>Gemini proposes. Code decides.</p>
            <List
              items={[
                "The counts are tallied from where each email was filed, not written by the AI.",
                "Gmail's own Spam label always wins. Then your sender rules. Then Gemini.",
                "A deadline is kept only if its quote really appears in the email's subject or preview. If it does not, it is dropped and the sync tells you how many.",
                "Nothing goes on your calendar until you press the button.",
              ]}
            />
          </Section>

          <Section icon={<ShieldCheck size={15} />} title="What leaves your computer">
            <List
              items={[
                "To Google Gemini: sender, subject, date and the preview of up to 150 emails per sync (the newest 90 from the last 3 months plus up to 60 unread ones). Never full message bodies, never attachments.",
                "For the daily voice overview: the title and time of each event on your primary Google Calendar in the next day and a half also go to Gemini. Never descriptions, guests, locations or meeting links.",
                "Gmail access is read-only. Signal Inbox cannot send, delete or label your mail.",
                "Email templates stay on your screen. What you type into one is not saved or sent anywhere; Gmail or your mail app only opens a draft when you click.",
                "Saved in the database: the digests, each deadline with its quote, your to-dos, reminders and notes, sender names with counts, and the subject and sender of unread Priority, My Team and HR emails so you can be warned before they are a week old. The email previews are not stored.",
              ]}
            />
          </Section>

          <Section icon={<TriangleAlert size={15} />} title="What it can miss">
            <List
              items={[
                "Only the newest 90 emails from the last 3 months (inbox and spam), plus up to 60 unread ones from the same window, are looked at. A very busy inbox can reach back less than 3 months.",
                "It reads the preview, not the whole email, so a date buried deep in a long message can be missed.",
                "The daily overview reads only your primary Google Calendar, not shared or other calendars. If the calendar cannot be reached, it says nothing about your schedule rather than guess.",
                "Gemini can file something in the wrong bucket. Click a sender chip under the digest to correct it for good.",
              ]}
            />
            {scanned !== null && (
              <p className="text-muted">
                Last sync read {scanned} email{scanned === 1 ? "" : "s"}
                {profile.lastSyncTokens ? ` and used ${profile.lastSyncTokens.toLocaleString("en-US")} Gemini tokens` : ""}.
              </p>
            )}
          </Section>

          <Section icon={<Keyboard size={15} />} title="Keyboard shortcuts">
            <dl className="grid grid-cols-[4.5rem_1fr] items-baseline gap-x-3 gap-y-2">
              {SHORTCUTS.map(({ keys, does }) => (
                <div key={keys} className="contents">
                  <dt>
                    <kbd className="chip justify-center font-mono">{keys}</kbd>
                  </dt>
                  <dd>{does}</dd>
                </div>
              ))}
            </dl>
            <p className="text-muted">Shortcuts pause while you are typing in a field.</p>
          </Section>
        </div>
      </div>
    </div>
  );
}
