import { z } from "zod";
import { isValidTimeZone } from "@/lib/format";
import { handle, json, readJson } from "@/server/http";
import { toPublicProfile, updateProfile } from "@/server/repo/profiles";
import { requireUser } from "@/server/session";

const PatchSchema = z.object({
  name: z.string().trim().max(80).optional(),
  role: z.string().trim().max(80).optional(),
  // An empty string clears the digest address.
  email: z.union([z.email(), z.literal("")]).nullable().optional(),
  theme: z.enum(["light", "dark"]).optional(),
  autoBriefing: z.boolean().optional(),
  timezone: z.string().refine(isValidTimeZone, "Unknown timezone").optional(),
});

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const { email, ...rest } = await readJson(req, PatchSchema);
  const updated = await updateProfile(user.id, {
    ...rest,
    ...(email !== undefined ? { email: email || null } : {}),
  });
  return json({ profile: toPublicProfile(updated) });
});
