// The welcome tour: what each scene says, how long it lasts, and when it opens by itself.
// Plain data and one pure rule, so both can be tested without a browser. No Node-only imports.

import type { Hue } from "./hues";

/** localStorage key that remembers this browser has been offered the tour. */
export const TOUR_SEEN_KEY = "si-tour-seen";

export type TourSceneId = "sort" | "deadlines" | "week" | "voice" | "write" | "calendar" | "private";

export interface TourScene {
  id: TourSceneId;
  /** Short name, used for the progress buttons. */
  label: string;
  /** The headline shown under the picture. */
  title: string;
  /** One or two plain sentences, shown as the caption. */
  caption: string;
  /** What is read aloud when narration is on. Kept short enough to finish inside `seconds`. */
  narration: string;
  seconds: number;
  /** The colour the picture takes. */
  hue: Hue;
}

export const TOUR_SCENES: TourScene[] = [
  {
    id: "sort",
    label: "Sorted inbox",
    title: "Your inbox, sorted",
    caption:
      "Every email from the last 3 months lands in a bucket like Priority, My Team or HR, with a one-line digest. The counts are tallied by code, not guessed by AI.",
    narration: "Every email is filed into a bucket like Priority, My Team or HR, with a one line summary.",
    seconds: 8,
    hue: "teal",
  },
  {
    id: "deadlines",
    label: "Deadlines",
    title: "Deadlines, with proof",
    caption:
      "Each work deadline comes with the exact sentence from the email. If that sentence is not really there, the deadline is dropped.",
    narration: "Each deadline shows the sentence that proves it. No proof in the email, no deadline.",
    seconds: 8,
    hue: "cobalt",
  },
  {
    id: "week",
    label: "Week-old warning",
    title: "Warned before a week is up",
    caption:
      "Unread Priority, My Team and HR emails are flagged two days before they turn 7 days old, so nothing quietly goes stale.",
    narration: "Unread priority, team and HR emails are flagged two days before they turn a week old.",
    seconds: 7,
    hue: "lagoon",
  },
  {
    id: "voice",
    label: "Voice",
    title: "Your day, out loud",
    caption:
      "Each morning a voice overview tells you who needs you, your meetings and to-dos. Speak or type commands any time.",
    narration: "Each day, a voice tells you your meetings and to-dos. Speak a command any time.",
    seconds: 9,
    hue: "aqua",
  },
  {
    id: "write",
    label: "Templates and stickers",
    title: "Emails, emoji and stickers",
    caption:
      "Dozens of email templates with fill-in blanks, and an emoji and sticker button in your notes, to-dos, reminders and templates.",
    narration: "Dozens of email templates with fill in blanks, plus emoji and stickers for your notes, tasks and reminders.",
    seconds: 8,
    hue: "periwinkle",
  },
  {
    id: "calendar",
    label: "Calendar",
    title: "Your calendar, one press away",
    caption: "Press C to open the calendar. A deadline goes onto Google Calendar only when you press its button.",
    narration: "Press C for the calendar. Nothing goes on Google Calendar until you press its button.",
    seconds: 7,
    hue: "indigo",
  },
  {
    id: "private",
    label: "Private by design",
    title: "Private by design",
    caption:
      "Gmail access is read-only. Gemini sees the sender, subject, date and a short preview, plus event titles and times for your daily overview. Never full messages.",
    narration: "Gmail access is read only. Gemini sees the sender, subject and a preview, plus event titles and times.",
    seconds: 8,
    hue: "moss",
  },
];

/** The whole tour, in seconds. */
export const TOUR_SECONDS = TOUR_SCENES.reduce((sum, scene) => sum + scene.seconds, 0);

/**
 * Should the tour open by itself? Only when this browser has never been offered it (`seen` is the
 * stored value, null when nothing is stored). Whoever skips it, or watches it, is not asked again;
 * the button in the header and in "How it works" plays it any time.
 */
export function shouldAutoOpenTour(seen: string | null): boolean {
  return seen === null;
}
