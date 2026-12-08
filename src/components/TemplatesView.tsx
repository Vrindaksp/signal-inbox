"use client";

import {
  ArrowLeft,
  CalendarClock,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Handshake,
  LayoutTemplate,
  LifeBuoy,
  ListChecks,
  Mail,
  Megaphone,
  MessageCircle,
  Search,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { spliceAtSelection } from "@/lib/emoji";
import { hueClass } from "@/lib/hues";
import {
  CATEGORIES,
  TEMPLATES,
  composeLinks,
  countBlanks,
  fillText,
  labelsFor,
  matchesQuery,
  segments,
  type CategoryId,
  type EmailTemplate,
  type Segment,
} from "@/lib/templates";
import type { Profile } from "@/lib/types";
import { useDialog } from "@/hooks/useDialog";
import { EmojiPicker } from "./EmojiPicker";

const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  everyday: MessageCircle,
  meetings: CalendarClock,
  deals: Handshake,
  announcements: Megaphone,
  requests: ClipboardCheck,
  people: Users,
  customers: LifeBuoy,
  projects: ListChecks,
};

type Notify = (message: string, tone?: "info" | "error") => void;

/** The preview is a sheet of paper, so it keeps its own light colours in both themes. */
const PAPER = { background: "#fbfcfd", color: "#1d2e3a", borderColor: "#c5d2db" } as const;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API blocked (an insecure page, or permission denied): try the old way.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * The template gallery: browse by category or search, open one, fill in its blanks beside a live
 * preview, then copy it or hand it to Gmail or your mail app. It never sends anything itself.
 */
export function TemplatesView({
  open,
  onClose,
  profile,
  notify,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  notify: Notify;
}) {
  if (!open) return null;
  return <TemplatesDialog onClose={onClose} profile={profile} notify={notify} />;
}

function TemplatesDialog({ onClose, profile, notify }: { onClose: () => void; profile: Profile; notify: Notify }) {
  const dialog = useDialog(true, onClose);
  const titleId = useId();
  const searchRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const template = TEMPLATES.find((t) => t.id === openId) ?? null;

  // Back in the gallery, the cursor goes to the search box (the card you clicked is gone).
  useEffect(() => {
    if (!template) searchRef.current?.focus();
  }, [template]);

  const visible = useMemo(
    () => TEMPLATES.filter((t) => (category === "all" || t.category === category) && matchesQuery(t, query)),
    [category, query],
  );
  const countIn = (id: CategoryId) => TEMPLATES.filter((t) => t.category === id).length;

  return (
    <div className="fixed inset-0 z-40 grid place-items-center p-2 sm:p-5" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-[#0b1620]/55" aria-hidden />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="card relative flex h-[min(52rem,calc(100vh-1rem))] w-full max-w-6xl flex-col overflow-hidden p-4 outline-none sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="flex items-center gap-2.5 text-xl font-bold tracking-tight sm:text-2xl">
              <span className="tile-icon !size-10 !rounded-xl" aria-hidden>
                <Mail size={20} />
              </span>
              Email templates
            </h2>
            <p className="mt-1 text-xs text-muted">
              Pick one, fill in the blanks, then copy it or open it in your mail app. Nothing is sent from here.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {template && (
              <button type="button" className="btn" onClick={() => setOpenId(null)} aria-label="Back to all templates">
                <ArrowLeft size={15} aria-hidden />
                <span className="hidden sm:inline">All templates</span>
              </button>
            )}
            <button type="button" className="btn btn-quiet btn-icon" onClick={onClose} aria-label="Close">
              <X size={18} aria-hidden />
            </button>
          </div>
        </div>

        {template ? (
          <TemplateEditor key={template.id} template={template} profile={profile} notify={notify} />
        ) : (
          <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
            <nav aria-label="Template categories" className="shrink-0 lg:w-56 lg:overflow-y-auto">
              <ul className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
                <li className="shrink-0">
                  <CategoryButton
                    label="All templates"
                    count={TEMPLATES.length}
                    hue="teal"
                    Icon={LayoutTemplate}
                    active={category === "all"}
                    onClick={() => setCategory("all")}
                  />
                </li>
                {CATEGORIES.map((c) => (
                  <li key={c.id} className="shrink-0">
                    <CategoryButton
                      label={c.label}
                      count={countIn(c.id)}
                      hue={c.hue}
                      Icon={CATEGORY_ICONS[c.id]}
                      active={category === c.id}
                      onClick={() => setCategory(c.id)}
                    />
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
              <label className="field flex shrink-0 items-center gap-2">
                <Search size={15} aria-hidden className="shrink-0 text-muted" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search templates: meeting, proposal, thank you…"
                  aria-label="Search templates"
                  className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
                />
              </label>
              <p className="shrink-0 px-1 text-xs text-muted" role="status" aria-live="polite">
                {category === "all" ? "Every category" : CATEGORIES.find((c) => c.id === category)?.blurb}
                {" · "}
                {visible.length} template{visible.length === 1 ? "" : "s"}
              </p>

              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                {visible.length === 0 ? (
                  <p className="px-1 py-6 text-sm text-muted">
                    No template matches &ldquo;{query}&rdquo;. Try fewer words, or pick All templates.
                  </p>
                ) : (
                  <ul className="grid auto-rows-max gap-4 pb-2 sm:grid-cols-2 xl:grid-cols-3">
                    {visible.map((t) => (
                      <li key={t.id}>
                        <TemplateCard template={t} onOpen={() => setOpenId(t.id)} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryButton({
  label,
  count,
  hue,
  Icon,
  active,
  onClick,
}: {
  label: string;
  count: number;
  hue: (typeof CATEGORIES)[number]["hue"];
  Icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${hueClass(hue)} flex w-full cursor-pointer items-center gap-2.5 rounded-full py-1.5 pr-3 pl-2 text-left text-sm whitespace-nowrap transition-colors ${
        active ? "nav-active font-semibold" : "border border-transparent hover:bg-inset"
      }`}
    >
      <span className="tile-hue size-7 rounded-lg" aria-hidden>
        <Icon size={15} />
      </span>
      <span className="flex-1">{label}</span>
      <span className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-bold tabular-nums ${active ? "" : "count-hue"}`}>
        {count}
      </span>
    </button>
  );
}

/** A Canva-style card: a small sheet showing the start of the email, then its name and tone. */
function TemplateCard({ template, onOpen }: { template: EmailTemplate; onOpen: () => void }) {
  const category = CATEGORIES.find((c) => c.id === template.category)!;
  const { subject, body } = useMemo(() => {
    const labels = labelsFor(template);
    return {
      subject: fillText(template.subject, {}, labels),
      body: fillText(template.body, {}, labels).slice(0, 320),
    };
  }, [template]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`${hueClass(category.hue)} card group flex w-full cursor-pointer flex-col gap-3 p-2.5 text-left motion-safe:transition-transform motion-safe:hover:-translate-y-0.5`}
    >
      <div aria-hidden className="relative h-44 overflow-hidden rounded-xl border" style={PAPER}>
        <div className="truncate px-3 py-1.5 text-[11px] font-bold" style={{ background: "var(--hue)", color: "var(--tile-ink)" }}>
          {subject}
        </div>
        <p className="px-3 pt-2.5 text-[10px] leading-snug whitespace-pre-line">{body}</p>
        <div className="absolute inset-x-0 bottom-0 h-16" style={{ background: "linear-gradient(to bottom, transparent, #fbfcfd)" }} />
      </div>
      <div className="px-1 pb-1">
        <h3 className="text-sm font-semibold">{template.title}</h3>
        <p className="mt-0.5 text-xs leading-snug text-muted">{template.blurb}</p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          <span className="chip chip-hue">{category.label}</span>
          <span className="chip">{template.tone}</span>
        </p>
      </div>
    </button>
  );
}

function Parts({ parts }: { parts: Segment[] }) {
  return (
    <>
      {parts.map((s, i) =>
        s.kind === "text" ? (
          <span key={i}>{s.text}</span>
        ) : s.kind === "filled" ? (
          <span key={i} className="rounded bg-[#d6ebee] px-0.5 text-[#123741]">
            {s.text}
          </span>
        ) : (
          <span key={i} className="rounded border border-dashed border-[#6b8394] bg-[#eaf0f4] px-1 text-[#2f4455]">
            {s.text}
          </span>
        ),
      )}
    </>
  );
}

function TemplateEditor({ template, profile, notify }: { template: EmailTemplate; profile: Profile; notify: Notify }) {
  const uid = useId();
  const category = CATEGORIES.find((c) => c.id === template.category)!;
  const labels = useMemo(() => labelsFor(template), [template]);

  const [fields, setFields] = useState<Record<string, string>>({});
  const [me, setMe] = useState({ name: profile.name.trim(), role: profile.role.trim() });
  const [toEmail, setToEmail] = useState("");
  // The blank the emoji button writes into: whichever one was used last, the first one to start.
  const [activeKey, setActiveKey] = useState(template.fields[0].key);
  const activeField = template.fields.find((f) => f.key === activeKey) ?? template.fields[0];

  const insertIntoBlank = (text: string): boolean => {
    const el = document.getElementById(`${uid}-${activeField.key}`) as HTMLInputElement | HTMLTextAreaElement | null;
    const current = fields[activeField.key] ?? "";
    const result = spliceAtSelection(current, el?.selectionStart ?? null, el?.selectionEnd ?? null, text, activeField.multiline ? 1000 : 300);
    if (!result) return false;
    setFields((prev) => ({ ...prev, [activeField.key]: result.value }));
    requestAnimationFrame(() => el?.setSelectionRange(result.caret, result.caret));
    return true;
  };

  // The cursor starts in the first blank.
  useEffect(() => {
    document.getElementById(`${uid}-${template.fields[0].key}`)?.focus();
  }, [uid, template]);

  const values = useMemo(
    () => ({
      ...fields,
      name: me.name,
      role: me.role,
      signature: me.name ? [me.name, me.role].filter(Boolean).join("\n") : "",
    }),
    [fields, me],
  );
  const subject = fillText(template.subject, values, labels);
  const body = fillText(template.body, values, labels);
  const blanks = countBlanks(template, values);
  const links = composeLinks(toEmail.trim(), subject, body);

  const copyEmail = async () => {
    const ok = await copyText(`Subject: ${subject}\n\n${body}`);
    if (!ok) {
      notify("Could not copy. Select the text in the preview and copy it by hand.", "error");
      return;
    }
    notify(blanks > 0 ? `Email copied. ${blanks} blank${blanks === 1 ? " is" : "s are"} still empty.` : "Email copied.");
  };

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto lg:flex-row lg:overflow-hidden">
      {/* Left: the blanks */}
      <form
        onSubmit={(e) => e.preventDefault()}
        aria-label={`Fill in ${template.title}`}
        className="inset shrink-0 p-4 lg:w-[22rem] lg:overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold">{template.title}</h3>
          <EmojiPicker
            onInsert={insertIntoBlank}
            getField={() => document.getElementById(`${uid}-${activeField.key}`)}
            label={`Add an emoji or sticker to ${activeField.label}`}
            className="btn btn-quiet btn-icon -mt-1 shrink-0"
          />
        </div>
        <p className="mt-0.5 text-xs text-muted">{template.blurb}</p>
        <p className="mt-1.5 text-xs text-muted">
          Emoji and stickers go into: <span className="font-semibold text-ink">{activeField.label}</span>
        </p>

        <div className="mt-4 flex flex-col gap-3.5">
          {template.fields.map((field) => {
            const id = `${uid}-${field.key}`;
            const common = {
              id,
              value: fields[field.key] ?? "",
              placeholder: field.placeholder,
              onChange: (e: { target: { value: string } }) => setFields((prev) => ({ ...prev, [field.key]: e.target.value })),
              onFocus: () => setActiveKey(field.key),
              className: "field",
            };
            return (
              <div key={field.key}>
                <label htmlFor={id} className="mb-1 block text-xs font-semibold">
                  {field.label}
                </label>
                {field.multiline ? <textarea {...common} rows={3} maxLength={1000} /> : <input {...common} type="text" maxLength={300} />}
              </div>
            );
          })}
        </div>

        <fieldset className="mt-5 border-t border-line pt-4">
          <legend className="eyebrow pr-2">Your details</legend>
          <div className="mt-2 flex flex-col gap-3.5">
            <div>
              <label htmlFor={`${uid}-me-name`} className="mb-1 block text-xs font-semibold">
                Your name
              </label>
              <input
                id={`${uid}-me-name`}
                type="text"
                className="field"
                value={me.name}
                maxLength={120}
                onChange={(e) => setMe((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor={`${uid}-me-role`} className="mb-1 block text-xs font-semibold">
                Your role
              </label>
              <input
                id={`${uid}-me-role`}
                type="text"
                className="field"
                value={me.role}
                maxLength={120}
                onChange={(e) => setMe((prev) => ({ ...prev, role: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor={`${uid}-to`} className="mb-1 block text-xs font-semibold">
                Send to (email address, optional)
              </label>
              <input
                id={`${uid}-to`}
                type="email"
                className="field"
                value={toEmail}
                placeholder="priya@company.com"
                maxLength={254}
                onChange={(e) => setToEmail(e.target.value)}
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted">Your name and role start from your profile. Changes here are not saved.</p>
        </fieldset>
      </form>

      {/* Right: the live preview and what to do with it */}
      <div className="flex shrink-0 flex-col gap-3 lg:min-h-0 lg:min-w-0 lg:flex-1 lg:shrink lg:overflow-y-auto lg:pr-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`${hueClass(category.hue)} chip chip-hue`}>{category.label}</span>
          <span className="chip">{template.tone}</span>
          <span className={`chip ${blanks === 0 ? "chip-accent" : ""}`} role="status" aria-live="polite">
            {blanks === 0 ? "All blanks filled" : `${blanks} blank${blanks === 1 ? "" : "s"} left`}
          </span>
        </div>

        <article aria-label="Email preview" className="rounded-2xl border p-5 shadow-sm" style={PAPER}>
          <dl className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-y-1.5 text-sm">
            <dt className="text-[#3f5163]">To</dt>
            <dd className="break-words">{toEmail.trim() || <span className="text-[#4a5d6e]">Add an address on the left, or pick one in your mail app</span>}</dd>
            <dt className="text-[#3f5163]">Subject</dt>
            <dd className="font-semibold break-words">
              <Parts parts={segments(template.subject, values, labels)} />
            </dd>
          </dl>
          <hr className="my-4" style={{ borderColor: "#d5dee5" }} />
          <div className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
            <Parts parts={segments(template.body, values, labels)} />
          </div>
        </article>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-accent" onClick={() => void copyEmail()}>
            <Copy size={15} aria-hidden /> Copy email
          </button>
          <a className="btn" href={links.gmail} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={15} aria-hidden /> Open in Gmail
          </a>
          <a className="btn" href={links.mailto}>
            <Mail size={15} aria-hidden /> Open in mail app
          </a>
        </div>
        <p className="text-xs text-muted">
          Gmail and your mail app open a draft. Nothing is sent until you press Send there. Fill the dashed blanks first, or edit them in the draft.
        </p>
      </div>
    </div>
  );
}
