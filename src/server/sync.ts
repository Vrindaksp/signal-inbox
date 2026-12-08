import { decrypt } from "./crypto";
import { getAccessToken, listRecentMessages } from "./google";
import { HttpError } from "./http";
import { saveDigests } from "./repo/digests";
import { insertDetected } from "./repo/items";
import { markSynced, type UserRecord } from "./repo/profiles";
import { triageMessages } from "./triage";

/** Pull recent Gmail, triage it with Gemini, and store counts, digests and deadlines. */
export async function syncInbox(user: UserRecord): Promise<{ scanned: number; deadlines: number }> {
  if (!user.googleRefreshTokenEnc) {
    throw new HttpError(400, "Connect Gmail & Calendar first.", "not_connected");
  }

  const accessToken = await getAccessToken(decrypt(user.googleRefreshTokenEnc));
  const messages = await listRecentMessages(accessToken, { maxResults: 40, days: 7 });
  const { digests, deadlines } = await triageMessages(user, messages);

  await Promise.all([saveDigests(user.id, digests), insertDetected(user.id, deadlines), markSynced(user.id)]);
  return { scanned: messages.length, deadlines: deadlines.length };
}
