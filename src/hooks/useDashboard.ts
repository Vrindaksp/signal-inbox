"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import type {
  ActionItem,
  DashboardData,
  Note,
  Profile,
  Reminder,
  SenderRule,
  TriageBucket,
  VoiceCommandResult,
} from "@/lib/types";

type Notify = (message: string, tone?: "info" | "error") => void;
type ProfilePatch = Partial<Pick<Profile, "name" | "role" | "email" | "theme" | "autoBriefing">>;

/** Put a moved/updated item in the right list: new open items on top, done items last. */
function placeItem(data: DashboardData, item: ActionItem): DashboardData {
  const deadlines = data.deadlines.filter((i) => i.id !== item.id);
  const rest = data.todos.filter((i) => i.id !== item.id);
  const open = rest.filter((i) => i.status === "todo");
  const done = rest.filter((i) => i.status === "done");
  if (item.status === "todo") return { ...data, deadlines, todos: [item, ...open, ...done] };
  if (item.status === "done") return { ...data, deadlines, todos: [...open, item, ...done] };
  return { ...data, deadlines, todos: rest }; // dismissed
}

const byRemindAt = (a: Reminder, b: Reminder) => a.remindAt.localeCompare(b.remindAt);

/** Dashboard state plus every mutation, kept in sync with the server's responses. */
export function useDashboard(notify: Notify) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** An admin has paused this person's access. */
  const [loadBlocked, setLoadBlocked] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [digestSending, setDigestSending] = useState(false);

  const update = useCallback((fn: (d: DashboardData) => DashboardData) => setData((d) => (d ? fn(d) : d)), []);

  const load = useCallback(async () => {
    try {
      setData(await api<DashboardData>("/api/dashboard"));
      setLoadError(null);
      setLoadBlocked(false);
    } catch (err) {
      setLoadError(errorMessage(err));
      setLoadBlocked(err instanceof ApiError && err.code === "blocked");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep the profile timezone equal to the browser's: briefings and reminders depend on it.
  const loaded = data !== null;
  const savedTimezone = data?.profile.timezone;
  useEffect(() => {
    if (!loaded) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || tz === savedTimezone) return;
    api<{ profile: Profile }>("/api/profile", { method: "PATCH", body: { timezone: tz } })
      .then(({ profile }) => update((d) => ({ ...d, profile })))
      .catch(() => {});
  }, [loaded, savedTimezone, update]);

  /** Run a mutation; report failures as a toast instead of throwing. */
  const attempt = useCallback(
    async (action: () => Promise<void>) => {
      try {
        await action();
      } catch (err) {
        notify(errorMessage(err), "error");
      }
    },
    [notify],
  );

  const sync = useCallback(async () => {
    setSyncing(true);
    await attempt(async () => {
      const res = await api<{ scanned: number; deadlines: number; dropped: number; dashboard: DashboardData }>(
        "/api/gmail/sync",
        { method: "POST", body: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } },
      );
      setData(res.dashboard);
      const dropped = res.dropped
        ? ` Skipped ${res.dropped} possible deadline${res.dropped === 1 ? "" : "s"} that could not be matched to the email text.`
        : "";
      notify(
        res.scanned === 0
          ? "Synced. No recent mail to triage."
          : `Triaged ${res.scanned} recent emails${res.deadlines ? `, found ${res.deadlines} deadline${res.deadlines === 1 ? "" : "s"}` : ""}.${dropped}`,
      );
    });
    setSyncing(false);
  }, [attempt, notify]);

  const updateProfile = useCallback(
    (patch: ProfilePatch) =>
      attempt(async () => {
        update((d) => ({ ...d, profile: { ...d.profile, ...patch } })); // optimistic
        try {
          const { profile } = await api<{ profile: Profile }>("/api/profile", { method: "PATCH", body: patch });
          update((d) => ({ ...d, profile }));
        } catch (err) {
          await load(); // roll back to what the server has
          throw err;
        }
      }),
    [attempt, load, update],
  );

  const addTodo = useCallback(
    (title: string) =>
      attempt(async () => {
        const { item } = await api<{ item: ActionItem }>("/api/action-items", { body: { title } });
        update((d) => placeItem(d, item));
      }),
    [attempt, update],
  );

  const setItemStatus = useCallback(
    (id: string, status: "todo" | "done" | "dismissed") =>
      attempt(async () => {
        const { item } = await api<{ item: ActionItem }>(`/api/action-items/${id}`, { method: "PATCH", body: { status } });
        update((d) => placeItem(d, item));
        if (status === "todo" && item.sourceSubject) notify("Moved to your to-do list.");
      }),
    [attempt, notify, update],
  );

  const deleteItem = useCallback(
    (id: string) =>
      attempt(async () => {
        await api(`/api/action-items/${id}`, { method: "DELETE" });
        update((d) => ({ ...d, todos: d.todos.filter((i) => i.id !== id) }));
      }),
    [attempt, update],
  );

  const addReminder = useCallback(
    (title: string, remindAt: string) =>
      attempt(async () => {
        const { reminder, calendarSynced } = await api<{ reminder: Reminder; calendarSynced: boolean }>("/api/reminders", {
          body: { title, remindAt },
        });
        update((d) => ({ ...d, reminders: [...d.reminders, reminder].sort(byRemindAt) }));
        notify(calendarSynced ? "Reminder added to Google Calendar." : "Reminder saved.");
      }),
    [attempt, notify, update],
  );

  /** "Add to Calendar" on a detected deadline. */
  const addDeadlineToCalendar = useCallback(
    (item: ActionItem) =>
      attempt(async () => {
        if (!item.dueAt) return;
        const { reminder, calendarSynced } = await api<{ reminder: Reminder; calendarSynced: boolean }>("/api/reminders", {
          body: {
            title: item.title,
            remindAt: item.dueAt,
            actionItemId: item.id,
            description: item.sourceSubject ? `From email: ${item.sourceSubject}` : undefined,
          },
        });
        update((d) => ({
          ...d,
          reminders: [...d.reminders, reminder].sort(byRemindAt),
          deadlines: d.deadlines.map((i) => (i.id === item.id ? { ...i, onCalendar: true } : i)),
        }));
        notify(calendarSynced ? "Added to Google Calendar." : "Saved as a reminder. Connect Calendar to sync it.");
      }),
    [attempt, notify, update],
  );

  const deleteReminder = useCallback(
    (id: string) =>
      attempt(async () => {
        await api(`/api/reminders/${id}`, { method: "DELETE" });
        update((d) => ({ ...d, reminders: d.reminders.filter((r) => r.id !== id) }));
      }),
    [attempt, update],
  );

  /**
   * "Always file this sender in <bucket>" (or null to go back to automatic). The rule is saved first,
   * then the inbox is re-triaged so the counts and digests reflect it.
   */
  const setSenderRule = useCallback(
    async (sender: string, bucket: TriageBucket | null) => {
      let saved = false;
      await attempt(async () => {
        if (bucket) {
          const { rules } = await api<{ rules: SenderRule[] }>("/api/sender-rules", { body: { sender, bucket } });
          update((d) => ({ ...d, senderRules: rules }));
        } else {
          const { rules } = await api<{ rules: SenderRule[] }>(
            `/api/sender-rules?sender=${encodeURIComponent(sender)}`,
            { method: "DELETE" },
          );
          update((d) => ({ ...d, senderRules: rules }));
        }
        saved = true;
      });
      if (saved) {
        notify(bucket ? "Saved. Re-triaging with your rule…" : "Back to automatic. Re-triaging…");
        await sync();
      }
    },
    [attempt, notify, sync, update],
  );

  const addNote = useCallback(
    (content: string) =>
      attempt(async () => {
        const { note } = await api<{ note: Note }>("/api/notes", { body: { content } });
        update((d) => ({ ...d, notes: [note, ...d.notes] }));
      }),
    [attempt, update],
  );

  const deleteNote = useCallback(
    (id: string) =>
      attempt(async () => {
        await api(`/api/notes/${id}`, { method: "DELETE" });
        update((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }));
      }),
    [attempt, update],
  );

  const hideWatched = useCallback(
    (id: string) =>
      attempt(async () => {
        await api(`/api/watched/${encodeURIComponent(id)}`, { method: "DELETE" });
        update((d) => ({ ...d, watched: d.watched.filter((e) => e.id !== id) }));
      }),
    [attempt, update],
  );

  const sendDigest = useCallback(async () => {
    setDigestSending(true);
    await attempt(async () => {
      const { to } = await api<{ to: string }>("/api/digest/send", { method: "POST", body: {} });
      notify(`Digest sent to ${to}.`);
    });
    setDigestSending(false);
  }, [attempt, notify]);

  /** Fold the result of a voice command into local state (the server already saved it). */
  const applyVoiceResult = useCallback(
    (result: VoiceCommandResult) => {
      update((d) => {
        let next = d;
        if (result.todo) next = placeItem(next, result.todo);
        if (result.reminder) next = { ...next, reminders: [...next.reminders, result.reminder].sort(byRemindAt) };
        if (result.note) next = { ...next, notes: [result.note, ...next.notes] };
        if (result.theme) next = { ...next, profile: { ...next.profile, theme: result.theme } };
        return next;
      });
    },
    [update],
  );

  return {
    data,
    loadError,
    loadBlocked,
    reload: load,
    syncing,
    digestSending,
    sync,
    sendDigest,
    updateProfile,
    addTodo,
    setItemStatus,
    deleteItem,
    addReminder,
    addDeadlineToCalendar,
    deleteReminder,
    addNote,
    deleteNote,
    hideWatched,
    setSenderRule,
    applyVoiceResult,
  };
}
