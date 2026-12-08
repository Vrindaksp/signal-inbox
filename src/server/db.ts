import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { requireEnv } from "./env";

// <false, false> = rows come back as plain objects in an array.
let client: NeonQueryFunction<false, false> | undefined;

/** Neon HTTP SQL client, used as a tagged template: await db()`select 1`. */
export function db(): NeonQueryFunction<false, false> {
  return (client ??= neon<false, false>(requireEnv("DATABASE_URL")));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export function iso(value: unknown): string {
  return (value instanceof Date ? value : new Date(String(value))).toISOString();
}

export function isoOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : iso(value);
}
