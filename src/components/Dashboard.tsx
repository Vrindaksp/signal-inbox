"use client";

import { CalendarDays, CircleHelp, Mail, PlayCircle, ShieldAlert, Sparkles, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { flashElement } from "@/lib/dom";
import { greetingFor } from "@/lib/format";
import { hueClass, type Hue } from "@/lib/hues";
import { dayKey, OVERVIEW_DAY_KEY, overviewDue } from "@/lib/overview";
import { computePulse } from "@/lib/pulse";
import type { SearchHit } from "@/lib/search";
import { shouldAutoOpenTour, TOUR_SEEN_KEY } from "@/lib/tour";
import type { BucketId, VoiceCommandResult } from "@/lib/types";
import { useDashboard } from "@/hooks/useDashboard";
import { useShortcuts } from "@/hooks/useShortcuts";
import { useSpeech } from "@/hooks/useSpeech";
import { AgingCard } from "./AgingCard";
import { BucketDigestCard } from "./BucketDigestCard";
import { CalendarView } from "./CalendarView";
import { DeadlinesCard } from "./DeadlinesCard";
import { HowItWorks } from "./HowItWorks";
import { InboxMix } from "./InboxMix";
import { NotesCard } from "./NotesCard";
import { OverviewOrb } from "./OverviewOrb";
import { RemindersCard } from "./RemindersCard";
import { SearchBar } from "./SearchBar";
import { Sidebar } from "./Sidebar";
import { TemplatesView } from "./TemplatesView";
import { TodoCard } from "./TodoCard";
import { ThemeSwitch, Toast } from "./ui";
import { ViewSwitch } from "./ViewSwitch";
import { VoiceBar, type BriefingState } from "./VoiceBar";
import { WelcomeTour } from "./WelcomeTour";

/** What the OAuth callback reports in `?google=error&reason=...`. */
const GOOGLE_ERRORS: Record<string, string> = {
  denied: "Google sign-in was cancelled, so nothing was connected.",
  state: "The sign-in session expired. Please try connecting again.",
  scope: "Gmail access was not granted. Tick the Gmail permission on Google's screen and try again.",
  unverified: "That Google account does not have a verified email address.",
  no_refresh_token:
    "Google did not grant offline access. Remove Signal Inbox at myaccount.google.com/permissions, then connect again.",
  config: "Google sign-in is not configured. Check the GOOGLE_* values in .env.local.",
  failed: "Could not connect Google. Please try again.",
  blocked: "Your access to Signal Inbox has been paused by your administrator.",
  domain: "Your organisation only allows certain email domains, and this Google account is not one of them.",
};

/** A "today at a glance" tile: a solid pastel when there is something to look at, a soft tint at zero. */
function GlanceTile({ count, label, hue }: { count: number; label: string; hue: Hue }) {
  return (
    <li className={`${hueClass(hue)} ${count > 0 ? "stat-tile" : "stat-tile-soft"} px-3 py-2`}>
      <span className="font-display block text-2xl leading-none font-bold tabular-nums">{count}</span>
      <span className={`mt-1 block text-xs font-semibold ${count > 0 ? "" : "text-muted"}`}>{label}</span>
    </li>
  );
}

/** The day (this browser's own) the daily overview last opened, or null if never or if storage is blocked. */
function lastOverviewDay(): string | null {
  try {
    return localStorage.getItem(OVERVIEW_DAY_KEY);
  } catch {
    return null;
  }
}

function markOverviewShown() {
  try {
    localStorage.setItem(OVERVIEW_DAY_KEY, dayKey(new Date()));
  } catch {
    /* blocked: it will simply open again next time */
  }
}

interface ToastState {
  id: number;
  message: string;
  tone: "info" | "error";
}

function Skeleton() {
  const block = "card animate-pulse";
  return (
    <div
      className="mx-auto grid max-w-[1500px] gap-5 p-4 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:p-5 xl:grid-cols-[17.5rem_minmax(0,1fr)_21rem]"
      aria-busy
    >
      <div className="flex flex-col gap-4">
        <div className={`${block} h-36`} />
        <div className={`${block} h-80`} />
      </div>
      <div className="flex flex-col gap-4">
        <div className={`${block} h-12`} />
        <div className={`${block} h-28`} />
        <div className={`${block} h-44`} />
        <div className={`${block} h-60`} />
      </div>
      <div className="flex flex-col gap-4">
        <div className={`${block} h-64`} />
        <div className={`${block} h-44`} />
      </div>
    </div>
  );
}

export function Dashboard() {
  const [toast, setToast] = useState<ToastState | null>(null);
  const notify = useCallback(
    (message: string, tone: "info" | "error" = "info") => setToast({ id: Date.now(), message, tone }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === "error" ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dash = useDashboard(notify);
  const { data, sync, applyVoiceResult, updateProfile } = dash;
  const { speak, stop, speaking, needsGesture } = useSpeech();

  const [activeBucket, setActiveBucket] = useState<BucketId>("priority");
  const [reply, setReply] = useState<string | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [commandBusy, setCommandBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [orbOpen, setOrbOpen] = useState(false);
  /** The overview as words: null while it is being put together, or if that failed. */
  const [briefingText, setBriefingText] = useState<string | null>(null);
  /** Counts overviews started and closed, so a late answer for one the person already closed is dropped. */
  const briefingRun = useRef(0);

  // ── Coming back from Google's consent screen ─────────────────────────
  const syncAfterConnect = useRef(false);
  const autoBriefed = useRef(false);
  const handledOAuth = useRef(false);
  useEffect(() => {
    if (handledOAuth.current) return;
    handledOAuth.current = true;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("google");
    if (!status) return;
    window.history.replaceState(null, "", window.location.pathname);
    autoBriefed.current = true; // the first sync is about to change what a briefing would say
    if (status === "connected") {
      syncAfterConnect.current = true;
      notify("Gmail & Calendar connected. Triaging your inbox…");
    } else {
      notify(GOOGLE_ERRORS[params.get("reason") ?? ""] ?? GOOGLE_ERRORS.failed, "error");
    }
  }, [notify]);

  const connected = data?.profile.googleConnected ?? false;
  useEffect(() => {
    if (syncAfterConnect.current && connected) {
      syncAfterConnect.current = false;
      void sync();
    }
  }, [connected, sync]);

  // ── Theme: the profile is the source of truth, localStorage avoids a flash ──
  const theme = data?.profile.theme;
  useEffect(() => {
    if (!theme) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem("si-theme", theme);
    } catch {
      /* private mode: the profile still remembers it */
    }
  }, [theme]);

  // ── The daily overview: the voice circle, and the briefing it reads out ──
  const runBriefing = useCallback(async () => {
    if (speaking) {
      stop();
      return;
    }
    const run = ++briefingRun.current;
    setBriefingText(null);
    setOrbOpen(true);
    markOverviewShown();
    setBriefingLoading(true);
    try {
      const { text } = await api<{ text: string }>("/api/briefing");
      if (run !== briefingRun.current) return; // closed while it was loading: stay quiet
      setBriefingText(text);
      setReply(text);
      speak(text);
    } catch (err) {
      if (run === briefingRun.current) notify(errorMessage(err), "error");
    } finally {
      if (run === briefingRun.current) setBriefingLoading(false);
    }
  }, [speaking, speak, stop, notify]);

  const closeOrb = useCallback(() => {
    briefingRun.current += 1; // anything still loading is no longer wanted
    stop();
    setBriefingLoading(false);
    setOrbOpen(false);
  }, [stop]);

  /** Say it again without asking for a new one; if there was none (it failed), ask again. */
  const replayOverview = useCallback(() => {
    if (briefingText) speak(briefingText);
    else void runBriefing();
  }, [briefingText, speak, runBriefing]);

  // On dashboard open: the welcome tour the first time in this browser; otherwise the voice overview,
  // once a day, if the profile asks for it. The tour is never talked over by a briefing.
  const loaded = data !== null;
  const autoBriefing = data?.profile.autoBriefing;
  useEffect(() => {
    if (!loaded || autoBriefed.current) return;
    autoBriefed.current = true;
    let seen: string | null = "private"; // storage is blocked: we cannot remember, so do not nag
    try {
      seen = localStorage.getItem(TOUR_SEEN_KEY);
    } catch {
      /* keep the default */
    }
    if (shouldAutoOpenTour(seen)) {
      try {
        localStorage.setItem(TOUR_SEEN_KEY, "1");
      } catch {
        /* not remembered: it was only going to open this once anyway */
      }
      setTourOpen(true);
      return;
    }
    if (autoBriefing && overviewDue(lastOverviewDay(), dayKey(new Date()))) void runBriefing();
  }, [loaded, autoBriefing, runBriefing]);

  // ── Voice and typed commands ─────────────────────────────────────────
  const runCommand = useCallback(
    async (text: string, viaVoice: boolean) => {
      setCommandBusy(true);
      try {
        const result = await api<VoiceCommandResult>("/api/voice/command", { body: { text } });
        applyVoiceResult(result);
        setReply(result.reply);
        // Typed commands stay quiet, except for an explicit request to hear the briefing.
        if (viaVoice || result.intent === "READ_BRIEFING") speak(result.reply);
      } catch (err) {
        notify(errorMessage(err), "error");
      } finally {
        setCommandBusy(false);
      }
    },
    [applyVoiceResult, speak, notify],
  );

  const pickSearchHit = useCallback((hit: SearchHit) => {
    if (hit.kind === "bucket" && hit.bucket) {
      setActiveBucket(hit.bucket);
      requestAnimationFrame(() => flashElement("bucket-digest"));
    } else {
      flashElement(`item-${hit.id}`);
    }
  }, []);

  // ── Keyboard shortcuts: 1-8 pick a bucket, B plays the briefing, ? opens the guide ──
  useShortcuts({
    onBucket: (index) => {
      const target = data?.buckets[index];
      if (target) setActiveBucket(target.bucket);
    },
    onBriefing: () => void runBriefing(),
    onCalendar: () => setCalendarOpen(true),
    onTemplates: () => setTemplatesOpen(true),
    onHelp: () => setHelpOpen(true),
  });

  // ── Render ───────────────────────────────────────────────────────────
  if (!data) {
    if (!dash.loadError) return <Skeleton />;
    if (dash.loadBlocked) {
      return (
        <div className="grid min-h-screen place-items-center p-6">
          <div className="card max-w-md p-6">
            <div className="flex items-center gap-2">
              <ShieldAlert size={18} aria-hidden className="text-danger" />
              <h1 className="font-semibold">Your access is paused</h1>
            </div>
            <p className="mt-3 text-sm">
              An administrator has paused your access to Signal Inbox. Nothing of yours was deleted. Ask them to
              restore it and this page will work again.
            </p>
            <button type="button" className="btn mt-4" onClick={() => void dash.reload()}>
              Check again
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="card max-w-md p-6">
          <div className="flex items-center gap-2 text-danger">
            <TriangleAlert size={18} aria-hidden />
            <h1 className="font-semibold">Could not load your dashboard</h1>
          </div>
          <p className="mt-3 text-sm break-words">{dash.loadError}</p>
          <p className="mt-2 text-sm text-muted">
            If this is a fresh setup, check <code>.env.local</code> and run <code>npm run db:migrate</code>.
          </p>
          <button type="button" className="btn btn-accent mt-4" onClick={() => void dash.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { profile } = data;
  const bucket = data.buckets.find((b) => b.bucket === activeBucket) ?? data.buckets[0];
  const briefingState: BriefingState = briefingLoading ? "loading" : speaking ? "speaking" : "idle";
  const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  const countOf = (id: BucketId) => data.buckets.find((b) => b.bucket === id)?.count ?? 0;
  const bucketById = (id: BucketId) => data.buckets.find((b) => b.bucket === id);
  const pulse = computePulse(data);
  const priorityFrom = (bucketById("priority")?.senders ?? [])
    .slice(0, 3)
    .map((s) => `${s.name || s.sender} ${s.count}`)
    .join(" · ");
  const glance = {
    priority: countOf("priority"),
    unread: countOf("unread"),
    deadlines: data.deadlines.length,
    openTodos: data.todos.filter((t) => t.status === "todo").length,
  };

  return (
    <div className="mx-auto grid max-w-[1500px] gap-5 p-4 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:p-5 xl:grid-cols-[17.5rem_minmax(0,1fr)_21rem]">
      <main className="order-1 flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">
        <header className="navy card card-hero flex flex-wrap items-start gap-x-4 gap-y-3 p-5">
          <span className="tile-icon" aria-hidden>
            <Sparkles size={22} />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="text-3xl leading-tight font-bold tracking-tight">
              {greetingFor(new Date().getHours())}
              {profile.name ? `, ${profile.name}` : ""}
            </h1>
            <p className="text-sm text-muted">{today}</p>
            <p className={`${hueClass(pulse.hue)} mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm`}>
              <span className="chip chip-hue" title="A plain-code summary of today. No AI involved.">
                {pulse.label}
              </span>
              <span>{pulse.line}</span>
            </p>
            {pulse.next && (
              <p className="mt-1 text-xs text-muted">
                <span className="font-semibold">Next up:</span> {pulse.next}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {profile.canViewAdmin && <ViewSwitch current="employee" readOnly={!profile.isAdmin} />}
            <button
              type="button"
              className="btn"
              onClick={() => setTemplatesOpen(true)}
              title="Email templates (T)"
            >
              <Mail size={16} aria-hidden />
              Templates
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setCalendarOpen(true)}
              aria-label="Open the calendar"
              title="Open the calendar (C)"
            >
              <CalendarDays size={16} aria-hidden />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setTourOpen(true)}
              aria-label="Watch the 1-minute tour"
              title="Watch the 1-minute tour"
            >
              <PlayCircle size={16} aria-hidden />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setHelpOpen(true)}
              aria-label="How it works and keyboard shortcuts"
              title="How it works (?)"
            >
              <CircleHelp size={16} aria-hidden />
            </button>
            <ThemeSwitch theme={profile.theme} onChange={(theme) => void updateProfile({ theme })} />
          </div>
          {/* The stat row: its own full-width line under the greeting, as in the reference picture */}
          <ul className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="Today at a glance">
            <GlanceTile count={glance.priority} label="priority" hue="teal" />
            <GlanceTile count={glance.unread} label="unread" hue="mist" />
            <GlanceTile count={glance.deadlines} label={glance.deadlines === 1 ? "deadline" : "deadlines"} hue="ice" />
            <GlanceTile count={glance.openTodos} label={glance.openTodos === 1 ? "open to-do" : "open to-dos"} hue="periwinkle" />
          </ul>
        </header>

        <SearchBar data={data} onPick={pickSearchHit} />
        <VoiceBar
          busy={commandBusy}
          briefing={briefingState}
          reply={reply}
          needsGesture={needsGesture}
          onCommand={runCommand}
          onBriefing={() => void runBriefing()}
        />
        <BucketDigestCard
          bucket={bucket}
          profile={profile}
          syncing={dash.syncing}
          senderRules={data.senderRules}
          onSync={() => void sync()}
          onRule={(sender, target) => void dash.setSenderRule(sender, target)}
        />
        {profile.googleConnected && (
          <AgingCard
            watched={data.watched}
            profile={profile}
            onToDo={(title) => void dash.addTodo(title)}
            onHide={(id) => void dash.hideWatched(id)}
          />
        )}
        <InboxMix
          buckets={data.buckets}
          active={activeBucket}
          onSelect={(id) => {
            setActiveBucket(id);
            requestAnimationFrame(() => flashElement("bucket-digest"));
          }}
        />
        <DeadlinesCard
          deadlines={data.deadlines}
          connected={profile.googleConnected}
          onMoveToTodo={(id) => void dash.setItemStatus(id, "todo")}
          onAddToCalendar={(item) => void dash.addDeadlineToCalendar(item)}
          onDismiss={(id) => void dash.setItemStatus(id, "dismissed")}
        />
      </main>

      <div className="order-2 lg:col-start-1 lg:row-span-2 lg:row-start-1 xl:row-span-1">
        <Sidebar
          profile={profile}
          buckets={data.buckets}
          activeBucket={activeBucket}
          syncing={dash.syncing}
          digestSending={dash.digestSending}
          onSelectBucket={setActiveBucket}
          onProfileChange={(patch) => void updateProfile(patch)}
          onSync={() => void sync()}
          onSendDigest={() => void dash.sendDigest()}
        />
      </div>

      {/* Below the centre column on tablets and small laptops; its own column from xl. */}
      <aside className="order-3 grid min-w-0 items-start gap-4 md:grid-cols-2 lg:col-start-2 lg:row-start-2 xl:sticky xl:top-5 xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100vh-2.5rem)] xl:grid-cols-1 xl:overflow-y-auto xl:pr-1">
        <TodoCard
          todos={data.todos}
          onAdd={(title) => void dash.addTodo(title)}
          onToggle={(id, status) => void dash.setItemStatus(id, status)}
          onDelete={(id) => void dash.deleteItem(id)}
        />
        <RemindersCard
          reminders={data.reminders}
          onAdd={(title, at) => void dash.addReminder(title, at)}
          onDelete={(id) => void dash.deleteReminder(id)}
          onOpenCalendar={() => setCalendarOpen(true)}
        />
        <div className="md:col-span-2 xl:col-span-1">
          <NotesCard
            notes={data.notes}
            onAdd={(content) => void dash.addNote(content)}
            onDelete={(id) => void dash.deleteNote(id)}
          />
        </div>
      </aside>

      <CalendarView
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        data={data}
        onAddReminder={(title, at) => void dash.addReminder(title, at)}
        onDeleteReminder={(id) => void dash.deleteReminder(id)}
        onMoveToTodo={(id) => void dash.setItemStatus(id, "todo")}
        onToggleTodo={(id, status) => void dash.setItemStatus(id, status)}
      />
      <TemplatesView open={templatesOpen} onClose={() => setTemplatesOpen(false)} profile={profile} notify={notify} />
      <HowItWorks
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        profile={profile}
        onTour={() => {
          setHelpOpen(false);
          setTourOpen(true);
        }}
      />
      <WelcomeTour open={tourOpen} onClose={() => setTourOpen(false)} connected={profile.googleConnected} />
      <OverviewOrb
        open={orbOpen}
        onClose={closeOrb}
        greeting={greetingFor(new Date().getHours())}
        name={profile.name}
        state={briefingState}
        text={briefingText}
        needsGesture={needsGesture}
        onStop={stop}
        onReplay={replayOverview}
        facts={{
          priority: glance.priority,
          priorityFrom,
          todos: glance.openTodos,
          deadlines: glance.deadlines,
          next: pulse.next,
        }}
      />
      {toast && <Toast key={toast.id} message={toast.message} tone={toast.tone} />}
    </div>
  );
}
