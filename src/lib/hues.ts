import type { BucketId } from "./types";

/** Names of the supporting hues defined in globals.css (the `--rose` … `--stone` tokens). */
export type Hue = "mint" | "rose" | "sky" | "violet" | "amber" | "teal" | "pink" | "orange" | "stone";

/** Each bucket keeps one colour everywhere it appears: sidebar, digest card, search. */
export const BUCKET_HUES: Record<BucketId, Hue> = {
  priority: "rose",
  team: "sky",
  hr: "violet",
  unread: "amber",
  newsletter: "teal",
  social: "pink",
  promotional: "orange",
  spam: "stone",
};

/** The two classes that put an element (and its children) in a hue. */
export function hueClass(hue: Hue): string {
  return `hue hue-${hue}`;
}
