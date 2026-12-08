import { NextResponse } from "next/server";
import { z } from "zod";

/** An error with an HTTP status that is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function json<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

/** Parse and validate a JSON request body. */
export async function readJson<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON.", "invalid_json");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
      .join("; ");
    throw new HttpError(400, detail, "invalid_body");
  }
  return parsed.data;
}

/** Validate a path-segment id before it reaches the database. */
export function parseId(id: string): string {
  if (!z.uuid().safeParse(id).success) throw new HttpError(400, "Invalid id.", "invalid_id");
  return id;
}

/** Wrap a route handler so thrown errors become consistent JSON responses. */
export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      }
      console.error(err);
      const detail = process.env.NODE_ENV !== "production" && err instanceof Error ? `: ${err.message}` : "";
      return NextResponse.json({ error: `Something went wrong on the server${detail}` }, { status: 500 });
    }
  };
}
