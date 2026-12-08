import type { BucketId } from "./types";

/**
 * Names of the hues defined in globals.css. Eight are chart colours sampled from the reference
 * picture; `alert` is the one red, used only for what is overdue.
 */
export type Hue = "cobalt" | "teal" | "aqua" | "periwinkle" | "indigo" | "moss" | "ice" | "steel" | "alert";

/** Each bucket keeps one colour everywhere it appears: sidebar, digest card, search. */
export const BUCKET_HUES: Record<BucketId, Hue> = {
  priority: "cobalt",
  team: "teal",
  hr: "periwinkle",
  unread: "aqua",
  newsletter: "moss",
  social: "indigo",
  promotional: "ice",
  spam: "steel",
};

/** The two classes that put an element (and its children) in a hue. */
export function hueClass(hue: Hue): string {
  return `hue hue-${hue}`;
}
