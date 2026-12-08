import type { BucketId } from "./types";

/**
 * Names of the hues defined in globals.css. All ten are sampled from the first reference picture
 * (its icon tiles, stat tiles and chart bars), so they sit together the way they do there: a
 * cool run from ice through teal and aqua to periwinkle and indigo. `alert` is the one strong
 * red, used only for what is overdue.
 */
export type Hue =
  | "cobalt"
  | "teal"
  | "aqua"
  | "periwinkle"
  | "indigo"
  | "moss"
  | "ice"
  | "steel"
  | "mist"
  | "lagoon"
  | "alert";

/** Each bucket keeps one colour everywhere it appears: sidebar, digest card, chart, search. */
export const BUCKET_HUES: Record<BucketId, Hue> = {
  priority: "teal",
  team: "aqua",
  hr: "ice",
  unread: "periwinkle",
  newsletter: "moss",
  social: "indigo",
  promotional: "cobalt",
  spam: "steel",
};

/** The two classes that put an element (and its children) in a hue. */
export function hueClass(hue: Hue): string {
  return `hue hue-${hue}`;
}
