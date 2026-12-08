import type { Reminder } from "@/lib/types";
import { decrypt } from "./crypto";
import { createCalendarEvent, getAccessToken } from "./google";
import { markOnCalendar } from "./repo/items";
import type { UserRecord } from "./repo/profiles";
import { createReminder } from "./repo/reminders";

export interface AddReminderResult {
  reminder: Reminder;
  /** True when the event was also created in Google Calendar. */
  calendarSynced: boolean;
}

/**
 * Save a reminder and, when Google is connected, mirror it into Google Calendar.
 * A Calendar failure never loses the reminder: it stays in the app and the
 * result reports that it was not synced.
 */
export async function addReminder(
  user: UserRecord,
  input: { title: string; remindAt: Date; actionItemId?: string; description?: string },
): Promise<AddReminderResult> {
  let eventId: string | null = null;
  if (user.googleRefreshTokenEnc) {
    try {
      const accessToken = await getAccessToken(decrypt(user.googleRefreshTokenEnc));
      eventId = await createCalendarEvent(accessToken, {
        title: input.title,
        start: input.remindAt,
        timeZone: user.timezone,
        description: input.description,
      });
    } catch (err) {
      console.warn("Google Calendar sync failed:", err instanceof Error ? err.message : err);
    }
  }

  const reminder = await createReminder(user.id, {
    title: input.title,
    remindAt: input.remindAt.toISOString(),
    googleEventId: eventId,
  });
  if (input.actionItemId) await markOnCalendar(user.id, input.actionItemId);
  return { reminder, calendarSynced: eventId !== null };
}
