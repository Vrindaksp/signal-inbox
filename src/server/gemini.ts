import { ApiError, GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from "@google/genai";
import { z } from "zod";
import { optionalEnv, requireEnv } from "./env";
import { HttpError } from "./http";

// Thin wrapper over @google/genai: one place for the client, model choice,
// retries and error mapping. Structured output uses a JSON Schema generated
// from the same zod schema that validates the response.

let client: GoogleGenAI | undefined;

function ai(): GoogleGenAI {
  return (client ??= new GoogleGenAI({ apiKey: requireEnv("GEMINI_API_KEY") }));
}

function modelName(): string {
  return optionalEnv("GEMINI_MODEL") ?? "gemini-4-hydrogen";
}

function thinkingConfig(): GenerateContentConfig["thinkingConfig"] {
  const levels: Record<string, ThinkingLevel> = {
    minimal: ThinkingLevel.MINIMAL,
    low: ThinkingLevel.LOW,
    medium: ThinkingLevel.MEDIUM,
    high: ThinkingLevel.HIGH,
  };
  const thinkingLevel = levels[(optionalEnv("GEMINI_THINKING_LEVEL") ?? "low").toLowerCase()];
  return thinkingLevel ? { thinkingLevel } : undefined; // "none" omits the setting
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generate(config: GenerateContentConfig, prompt: string) {
  const maxAttempts = 3;
  for (let attempt = 1; ; attempt++) {
    try {
      return await ai().models.generateContent({ model: modelName(), contents: prompt, config });
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      const transient = status === 429 || status === 500 || status === 503;
      if (transient && attempt < maxAttempts) {
        await sleep(700 * 2 ** (attempt - 1));
        continue;
      }
      if (status === 429) throw new HttpError(503, "Gemini is rate limiting requests. Try again in a moment.", "gemini_rate_limit");
      const message = err instanceof Error ? err.message.replace(/\s+/g, " ").slice(0, 240) : "unknown error";
      throw new HttpError(502, `Gemini request failed${status ? ` (${status})` : ""}: ${message}`, "gemini_error");
    }
  }
}

/** Ask Gemini for JSON matching a zod schema; the result is validated before it is returned. */
export async function generateStructured<S extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: S;
}): Promise<z.infer<S>> {
  return (await generateStructuredWithUsage(opts)).data;
}

/** Like generateStructured, and also reports the tokens the call used (null if Gemini did not say). */
export async function generateStructuredWithUsage<S extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: S;
}): Promise<{ data: z.infer<S>; tokens: number | null }> {
  const { $schema: _ignored, ...jsonSchema } = z.toJSONSchema(opts.schema) as Record<string, unknown>;
  void _ignored;
  const response = await generate(
    {
      systemInstruction: opts.system,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      thinkingConfig: thinkingConfig(),
    },
    opts.prompt,
  );
  const text = response.text;
  if (!text) throw new HttpError(502, "Gemini returned an empty response.", "gemini_empty");

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new HttpError(502, "Gemini returned malformed JSON.", "gemini_bad_json");
  }
  const parsed = opts.schema.safeParse(raw);
  if (!parsed.success) {
    console.error("Gemini response failed validation", parsed.error.issues);
    throw new HttpError(502, "Gemini returned an unexpected response shape.", "gemini_bad_shape");
  }
  return { data: parsed.data, tokens: response.usageMetadata?.totalTokenCount ?? null };
}

/** Ask Gemini for plain text. */
export async function generateText(opts: { system: string; prompt: string }): Promise<string> {
  const response = await generate(
    { systemInstruction: opts.system, thinkingConfig: thinkingConfig() },
    opts.prompt,
  );
  const text = response.text?.trim();
  if (!text) throw new HttpError(502, "Gemini returned an empty response.", "gemini_empty");
  return text;
}
