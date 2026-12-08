"use client";

import {
  Activity,
  ArrowLeft,
  Eye,
  Pause,
  Play,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useDialog } from "@/hooks/useDialog";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { hueClass, type Hue } from "@/lib/hues";
import type { ActivityEntry, ActivityKind, AdminOverview, AdminPerson } from "@/lib/types";
import { CardHeader, EmptyHint, Toast } from "./ui";
import { ViewSwitch } from "./ViewSwitch";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");

function Tile({ value, label, hue }: { value: string; label: string; hue: Hue }) {
  return (
    <li className={`${hueClass(hue)} stat-tile px-3 py-2`}>
      <span className="font-display block text-2xl leading-none font-bold tabular-nums">{value}</span>
      <span className="mt-1 block text-xs font-semibold">{label}</span>
    </li>
  );
}

/** A centred message for "not allowed", "not set up" and "could not load". */
function Notice({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="card max-w-md p-6">
        <div className="flex items-center gap-2">
          <TriangleAlert size={18} aria-hidden className="text-danger" />
          <h1 className="font-semibold">{title}</h1>
        </div>
        <div className="mt-3 space-y-2 text-sm">{children}</div>
        <div className="mt-4 flex gap-2">
          <Link href="/" className="btn">
            <ArrowLeft size={15} aria-hidden />
            Back to your inbox
          </Link>
          {action}
        </div>
      </div>
    </div>
  );
}

function ConfirmRemove({
  person,
  busy,
  onCancel,
  onConfirm,
}: {
  person: AdminPerson | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const panel = useDialog(person !== null, onCancel);
  const titleId = useId();
  if (!person) return null;
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="absolute inset-0 bg-[#0b1620]/55" aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="card relative w-full max-w-md p-6 outline-none"
      >
        <h2 id={titleId} className="text-lg font-bold">
          Remove {person.email}?
        </h2>
        <p className="mt-3 text-sm">
          This deletes everything stored about them: digests, deadlines, to-dos, reminders, notes and sender rules. It
          also withdraws the Gmail access Signal Inbox holds for them. It cannot be undone.
        </p>
        <p className="mt-2 text-sm text-muted">
          They could connect again later. To keep them out, pause their access instead.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn !text-danger"
            style={{ background: "color-mix(in srgb, var(--danger) 13%, var(--surface-top))" }}
            onClick={onConfirm}
            disabled={busy}
          >
            <Trash2 size={15} aria-hidden />
            {busy ? "Removing…" : "Remove person"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PersonRow({
  person,
  limit,
  busy,
  readOnly,
  onPause,
  onRemove,
}: {
  person: AdminPerson;
  limit: number | null;
  busy: boolean;
  readOnly: boolean;
  onPause: () => void;
  onRemove: () => void;
}) {
  const initial = (person.name.trim()[0] ?? person.email[0] ?? "?").toUpperCase();
  const share = limit ? Math.min(100, Math.round((person.tokens30d / limit) * 100)) : null;
  const overLimit = limit != null && person.tokens30d >= limit;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <span className={`${hueClass(person.blocked ? "steel" : "teal")} tile-hue size-9 shrink-0 font-bold`} aria-hidden>
        {initial}
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
          <span className="truncate">{person.name || person.email}</span>
          {person.isYou && <span className="chip chip-accent">You</span>}
          {person.isAdmin && <span className="chip chip-accent">Admin</span>}
          {person.isViewer && <span className="chip">Viewer</span>}
          {person.blocked && <span className="chip chip-danger">Paused</span>}
        </p>
        <p className="truncate text-xs text-muted">
          {person.name ? `${person.email}` : ""}
          {person.name && person.role ? " · " : ""}
          {person.role}
        </p>
      </div>
      <div className="basis-44 text-xs text-muted">
        <p>
          {person.lastSyncedAt ? (
            <>
              Synced {formatRelative(person.lastSyncedAt)}
              {person.lastSyncScanned != null && <> · {person.lastSyncScanned} emails</>}
            </>
          ) : (
            "Not synced yet"
          )}
        </p>
        <p className={overLimit ? "font-semibold text-danger" : ""}>
          {full.format(person.tokens30d)} tokens · {person.syncs30d} {person.syncs30d === 1 ? "sync" : "syncs"} (30 days)
        </p>
        {share !== null && (
          <div
            className="mt-1 h-1.5 overflow-hidden rounded-full bg-inset"
            role="progressbar"
            aria-label={`${person.email} AI allowance used`}
            aria-valuenow={share}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${share}%`, background: overLimit ? "var(--danger)" : "var(--accent-strong)" }}
            />
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {readOnly ? null : person.isYou || person.isAdmin ? (
          <span className="w-[8.5rem] text-right text-xs text-muted">Managed on the server</span>
        ) : (
          <>
            <button type="button" className="btn" onClick={onPause} disabled={busy}>
              {person.blocked ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
              {person.blocked ? "Restore" : "Pause"}
            </button>
            <button
              type="button"
              className="btn btn-icon !text-danger"
              onClick={onRemove}
              disabled={busy}
              aria-label={`Remove ${person.email}`}
              title="Remove this person"
            >
              <Trash2 size={15} aria-hidden />
            </button>
          </>
        )}
      </div>
    </li>
  );
}

const KIND_LABELS: Record<ActivityKind | "all", string> = {
  all: "All",
  admin: "Admin",
  connect: "Sign-ins",
  sync: "Syncs",
};

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm">
      <time
        dateTime={entry.at}
        title={new Date(entry.at).toLocaleString()}
        className="w-24 shrink-0 text-xs text-muted tabular-nums"
      >
        {formatRelative(entry.at)}
      </time>
      <span className="min-w-0 flex-1 basis-64">
        <span className="font-semibold">{entry.actor || "Unknown"}</span> · {entry.action}
        {entry.subject && <span className="text-muted"> · {entry.subject}</span>}
      </span>
      {entry.kind === "sync" && (
        <span className="text-xs text-muted tabular-nums">
          {entry.scanned ?? 0} emails · {full.format(entry.tokens ?? 0)} tokens
        </span>
      )}
    </li>
  );
}

export function AdminConsole() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [failure, setFailure] = useState<{ message: string; code?: string; status?: number } | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string; tone: "info" | "error" } | null>(null);
  const notify = useCallback(
    (message: string, tone: "info" | "error" = "info") => setToast({ id: Date.now(), message, tone }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === "error" ? 8000 : 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const load = useCallback(async () => {
    try {
      setOverview(await api<AdminOverview>("/api/admin/overview"));
      setFailure(null);
    } catch (err) {
      setFailure({
        message: errorMessage(err),
        code: err instanceof ApiError ? err.code : undefined,
        status: err instanceof ApiError ? err.status : undefined,
      });
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AdminPerson | null>(null);
  const [filter, setFilter] = useState<ActivityKind | "all">("all");
  const [showAll, setShowAll] = useState(false);

  // Access-rule form: kept as text while editing, validated by the server on save.
  const [domainsText, setDomainsText] = useState("");
  const [limitText, setLimitText] = useState("");
  const [saving, setSaving] = useState(false);
  const settings = overview?.settings;
  useEffect(() => {
    if (!settings) return;
    setDomainsText(settings.allowedDomains.join(", "));
    setLimitText(settings.monthlyTokenLimit == null ? "" : String(settings.monthlyTokenLimit));
  }, [settings]);

  const parsedDomains = useMemo(() => domainsText.split(/[\s,;]+/).filter(Boolean), [domainsText]);
  const dirty =
    settings !== undefined &&
    (parsedDomains.join(",").toLowerCase() !== settings.allowedDomains.join(",") ||
      limitText.trim() !== (settings.monthlyTokenLimit == null ? "" : String(settings.monthlyTokenLimit)));

  const saveRules = async () => {
    const limit = limitText.trim() === "" ? null : Number(limitText.replace(/[,_\s]/g, ""));
    if (limit !== null && !Number.isInteger(limit)) {
      notify("The token limit must be a whole number, or empty for no limit.", "error");
      return;
    }
    setSaving(true);
    try {
      await api("/api/admin/settings", {
        method: "PATCH",
        body: { allowedDomains: parsedDomains, monthlyTokenLimit: limit },
      });
      await load();
      notify("Access rules saved.");
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const togglePause = async (person: AdminPerson) => {
    setBusyId(person.id);
    try {
      await api(`/api/admin/people/${person.id}`, { method: "PATCH", body: { paused: !person.blocked } });
      await load();
      notify(person.blocked ? `${person.email} can use Signal Inbox again.` : `${person.email} is paused.`);
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusyId(removing.id);
    try {
      const result = await api<{ revoked: boolean }>(`/api/admin/people/${removing.id}`, { method: "DELETE" });
      const email = removing.email;
      setRemoving(null);
      await load();
      notify(
        result.revoked
          ? `${email} was removed and their Gmail access was revoked.`
          : `${email} was removed. Google did not confirm the revoke, so ask them to check myaccount.google.com/permissions.`,
        result.revoked ? "info" : "error",
      );
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  };

  if (!overview) {
    if (!failure) {
      return (
        <div className="mx-auto grid max-w-5xl gap-4 p-4 lg:p-5" aria-busy>
          <div className="card h-40 animate-pulse" />
          <div className="card h-72 animate-pulse" />
        </div>
      );
    }
    if (failure.code === "needs_google") {
      return (
        <Notice
          title="Connect Google to see the admin view"
          action={
            <a href="/api/auth/google" className="btn btn-accent">
              Connect Gmail &amp; Calendar
            </a>
          }
        >
          <p>The admin view is open to everyone who has connected a Google account. You haven&apos;t yet in this browser.</p>
          <p className="text-muted">Gmail access is read-only. You come straight back to your dashboard afterwards.</p>
        </Notice>
      );
    }
    if (failure.code === "not_admin" || failure.status === 403) {
      return (
        <Notice title="Admins only">
          <p>
            This page is for people listed in the server&apos;s ADMIN_EMAILS (or ADMIN_VIEWER_EMAILS, view only) who
            have connected that Google account.
          </p>
          <p className="text-muted">If that should be you, connect Gmail with your admin address and come back.</p>
        </Notice>
      );
    }
    return (
      <Notice
        title={failure.code === "needs_migration" ? "One setup step left" : "Could not load the admin page"}
        action={
          <button type="button" className="btn btn-accent" onClick={() => void load()}>
            Try again
          </button>
        }
      >
        <p className="break-words">{failure.message}</p>
      </Notice>
    );
  }

  const { totals, people, readOnly } = overview;
  const q = query.trim().toLowerCase();
  const shown = q
    ? people.filter((p) => `${p.name} ${p.email} ${p.role}`.toLowerCase().includes(q))
    : people;
  const entries = overview.activity.filter((a) => filter === "all" || a.kind === filter);
  const visibleEntries = showAll ? entries : entries.slice(0, 20);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-4 lg:p-5">
      <header className="navy card card-hero flex flex-wrap items-start gap-x-4 gap-y-3 p-5">
        <span className="tile-icon" aria-hidden>
          <ShieldCheck size={22} />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="text-3xl leading-tight font-bold tracking-tight">Admin</h1>
          <p className="text-sm text-muted">Who is using Signal Inbox, and how much.</p>
          {readOnly && (
            <p className="chip mt-2 inline-flex items-center gap-1.5" role="note">
              <Eye size={13} aria-hidden />
              View only: you can look around, but nothing here can be changed from your account. Other
              people&apos;s addresses are partly hidden.
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            You can see who has connected and their usage. You never see anyone&apos;s email, digests, deadlines,
            to-dos, reminders or notes.
          </p>
        </div>
        <ViewSwitch current="admin" readOnly={readOnly} />
        <ul className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4" aria-label="Organisation at a glance">
          <Tile value={String(totals.people)} label={totals.people === 1 ? "person" : "people"} hue="teal" />
          <Tile value={String(totals.activeThisWeek)} label="active this week" hue="mist" />
          <Tile value={compact.format(totals.tokens30d)} label="AI tokens, 30 days" hue="ice" />
          <Tile value={String(totals.paused)} label="paused" hue="periwinkle" />
        </ul>
      </header>

      <section className="card card-wash hue hue-teal p-4 sm:p-5" aria-label="People">
        <CardHeader title="People" count={people.length} icon={Users} />
        <label className="field mb-2 flex items-center gap-2">
          <Search size={15} aria-hidden className="shrink-0 text-muted" />
          <input
            type="search"
            placeholder="Search by name, email or role"
            aria-label="Search people"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
          />
        </label>
        {shown.length === 0 ? (
          <EmptyHint>
            {people.length === 0
              ? "Nobody has connected Gmail yet. People show up here after they connect."
              : "Nobody matches that search."}
          </EmptyHint>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                limit={overview.settings.monthlyTokenLimit}
                busy={busyId === person.id}
                readOnly={readOnly}
                onPause={() => void togglePause(person)}
                onRemove={() => setRemoving(person)}
              />
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">
          {totals.visitors} other {totals.visitors === 1 ? "browser has" : "browsers have"} opened the app without
          connecting Gmail. They hold no mail data, so they are not listed.
        </p>
      </section>

      <section className="card card-wash hue hue-periwinkle p-4 sm:p-5" aria-label="Access rules">
        <CardHeader title="Access rules" icon={SlidersHorizontal} />
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="eyebrow">Allowed email domains</span>
            <input
              className="field mt-1.5"
              placeholder="acme.com, acme.co.uk"
              value={domainsText}
              onChange={(e) => setDomainsText(e.target.value)}
              readOnly={readOnly}
              aria-describedby="rule-domains-help"
              spellCheck={false}
            />
            <span id="rule-domains-help" className="mt-1.5 block text-xs text-muted">
              Only Google accounts on these domains can connect Gmail. Leave empty to allow any account. Admins are
              always allowed.
            </span>
          </label>
          <label className="block">
            <span className="eyebrow">AI tokens per person, every 30 days</span>
            <input
              className="field mt-1.5"
              placeholder="No limit"
              inputMode="numeric"
              value={limitText}
              onChange={(e) => setLimitText(e.target.value)}
              readOnly={readOnly}
              aria-describedby="rule-limit-help"
            />
            <span id="rule-limit-help" className="mt-1.5 block text-xs text-muted">
              Counts the tokens Gemini uses when someone syncs their inbox. At the limit, syncing pauses until older
              syncs age out. Minimum 10,000.
            </span>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-xs text-muted">
            Admins: {overview.admins.length ? overview.admins.join(", ") : "none set"}. Set by ADMIN_EMAILS on the
            server.
            {overview.viewers.length > 0 && <> View only: {overview.viewers.join(", ")}. Set by ADMIN_VIEWER_EMAILS.</>}
          </p>
          {readOnly ? (
            <span className="text-xs text-muted">Only admins can change these rules.</span>
          ) : (
            <button type="button" className="btn btn-accent" onClick={() => void saveRules()} disabled={!dirty || saving}>
              {saving ? "Saving…" : "Save rules"}
            </button>
          )}
        </div>
      </section>

      <section className="card card-wash hue hue-mist p-4 sm:p-5" aria-label="Activity">
        <CardHeader
          title="Activity"
          icon={Activity}
          action={
            <div role="radiogroup" aria-label="Filter activity" className="segmented shrink-0">
              {(Object.keys(KIND_LABELS) as (ActivityKind | "all")[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  role="radio"
                  aria-checked={filter === kind}
                  onClick={() => {
                    setFilter(kind);
                    setShowAll(false);
                  }}
                >
                  {KIND_LABELS[kind]}
                </button>
              ))}
            </div>
          }
        />
        {entries.length === 0 ? (
          <EmptyHint>Nothing here yet.</EmptyHint>
        ) : (
          <ul className="divide-y divide-line">
            {visibleEntries.map((entry) => (
              <ActivityRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
        {entries.length > visibleEntries.length && (
          <button type="button" className="btn mt-3" onClick={() => setShowAll(true)}>
            Show {entries.length - visibleEntries.length} more
          </button>
        )}
        <p className="mt-3 text-xs text-muted">
          Totals for the last 30 days: {full.format(totals.syncs30d)} syncs, {full.format(totals.emailsRead30d)} emails
          looked at, {full.format(totals.tokens30d)} AI tokens.
        </p>
      </section>

      <ConfirmRemove
        person={removing}
        busy={removing !== null && busyId === removing.id}
        onCancel={() => setRemoving(null)}
        onConfirm={() => void remove()}
      />
      {toast && <Toast key={toast.id} message={toast.message} tone={toast.tone} />}
    </div>
  );
}
