import { HttpError } from "./http";

/** Read a required environment variable, failing with a helpful message. */
export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new HttpError(500, `The server is missing ${name}. Add it to .env.local (see .env.example).`, "missing_env");
  }
  return value;
}

export function optionalEnv(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

/** Public origin of the app, without a trailing slash. */
export function appUrl(): string {
  const explicit = optionalEnv("APP_URL");
  const vercel = optionalEnv("VERCEL_PROJECT_PRODUCTION_URL");
  const url = explicit ?? (vercel ? `https://${vercel}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}
