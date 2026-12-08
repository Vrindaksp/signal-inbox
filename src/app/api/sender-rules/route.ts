import { z } from "zod";
import { TRIAGE_BUCKETS } from "@/lib/types";
import { handle, HttpError, json, readJson } from "@/server/http";
import { deleteRule, listRules, upsertRule } from "@/server/repo/rules";
import { requireUser } from "@/server/session";

const Sender = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .regex(/^[^\s@]+@[^\s@]+$/, "A sender must be an email address.");

const RuleSchema = z.object({ sender: Sender, bucket: z.enum(TRIAGE_BUCKETS) });

/** "Always file mail from this sender in this bucket." Takes effect on the next sync. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { sender, bucket } = await readJson(req, RuleSchema);
  await upsertRule(user.id, sender, bucket);
  return json({ rules: await listRules(user.id) }, { status: 201 });
});

/** Go back to automatic filing for a sender: DELETE /api/sender-rules?sender=dana@acme.test */
export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const parsed = Sender.safeParse(new URL(req.url).searchParams.get("sender") ?? "");
  if (!parsed.success) throw new HttpError(400, "Say which sender to reset.", "bad_request");
  await deleteRule(user.id, parsed.data);
  return json({ rules: await listRules(user.id) });
});
