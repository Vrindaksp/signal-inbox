import { z } from "zod";
import { requireAdmin, updateSettings } from "@/server/admin";
import { handle, json, readJson } from "@/server/http";

// "acme.com", "mail.acme.co.uk". A leading "@" is tolerated and stripped.
const Domain = z
  .string()
  .trim()
  .toLowerCase()
  .transform((d) => d.replace(/^@/, ""))
  .pipe(
    z
      .string()
      .max(100)
      .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/, "Use a domain such as acme.com."),
  );

const SettingsSchema = z.object({
  allowedDomains: z.array(Domain).max(20, "At most 20 domains."),
  monthlyTokenLimit: z.number().int().min(10_000, "The limit must be at least 10,000 tokens.").max(1_000_000_000).nullable(),
});

/** Who may connect Gmail, and how many AI tokens one person may use in 30 days. */
export const PATCH = handle(async (req: Request) => {
  const admin = await requireAdmin();
  const body = await readJson(req, SettingsSchema);
  const settings = await updateSettings(admin, {
    allowedDomains: [...new Set(body.allowedDomains)],
    monthlyTokenLimit: body.monthlyTokenLimit,
  });
  return json({ settings });
});
