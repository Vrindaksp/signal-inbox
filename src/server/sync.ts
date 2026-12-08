import { assertSyncAllowed } from "./admin";
import { decrypt } from "./crypto";
import { getAccessToken, listRecentMessages } from "./google";
import { HttpError } from "./http";
import { logActivity } from "./repo/admin";
import { saveDigests } from "./repo/digests";
import { insertDetected } from "./repo/items";
import { markSynced, type UserRecord } from "./repo/profiles";
import { listRules } from "./repo/rules";
import { saveWatched } from "./repo/watched";
import { triageMessages } from "./triage";

export interface SyncResult {
  scanned: number;
  deadlines: number;
  /** Deadlines Gemini proposed that were dropped because their quote is not in the email. */
  dropped: number;
  tokens: number | null;
}

/** Pull three months of Gmail, triage it with Gemini, and store counts, digests, senders, deadlines and the unread mail to watch. */
export async function syncInbox(user: UserRecord): Promise<SyncResult> {
  if (!user.googleRefreshTokenEnc) {
    throw new HttpError(400, "Connect Gmail & Calendar first.", "not_connected");
  }

  await assertSyncAllowed(user);
  const accessToken = await getAccessToken(decrypt(user.googleRefreshTokenEnc));
  const [messages, rules] = await Promise.all([
    listRecentMessages(accessToken),
    listRules(user.id),
  ]);
  const { digests, deadlines, dropped, tokens, watch } = await triageMessages(user, messages, rules);

  await Promise.all([
    saveDigests(user.id, digests),
    insertDetected(user.id, deadlines),
    saveWatched(user.id, watch),
    markSynced(user.id, { scanned: messages.length, tokens }),
    logActivity({
      kind: "sync",
      userId: user.id,
      actor: user.googleEmail ?? "",
      action: "Synced inbox",
      scanned: messages.length,
      tokens,
    }),
  ]);
  return { scanned: messages.length, deadlines: deadlines.length, dropped, tokens };
}
