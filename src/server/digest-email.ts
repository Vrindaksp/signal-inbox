import { Resend } from "resend";
import { groupAging, senderLabel } from "@/lib/aging";
import { formatWhen } from "@/lib/format";
import { BUCKET_LABELS, type DashboardData } from "@/lib/types";
import { loadDashboard } from "./dashboard";
import { optionalEnv, requireEnv } from "./env";
import { HttpError } from "./http";
import type { UserRecord } from "./repo/profiles";

// Emails the user a compact version of the dashboard: bucket counts with
// one-line digests, detected deadlines and open to-dos. Everything that came
// from an email is HTML-escaped before it goes into the message.

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function render(user: UserRecord, data: DashboardData) {
  const tz = user.timezone;
  const buckets = data.buckets.filter((b) => b.count > 0);
  const openTodos = data.todos.filter((t) => t.status === "todo");
  const due = (iso: string | null, text: string | null) => (iso ? formatWhen(iso, tz) : (text ?? "no date"));

  const heading = (label: string) =>
    `<h2 style="margin:28px 0 10px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#0e7a60">${label}</h2>`;
  const row = (title: string, meta: string) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #e6e3dc"><div style="font-weight:600;color:#1f2a2e">${esc(title)}</div>` +
    `<div style="font-size:13px;color:#5b6764">${esc(meta)}</div></td></tr>`;

  const bucketRows = buckets.length
    ? buckets.map((b) => row(`${BUCKET_LABELS[b.bucket]} · ${b.count}`, b.digest)).join("")
    : row("Nothing new", "Sync your inbox to see today's digest.");
  const deadlineRows = data.deadlines.length
    ? data.deadlines.map((d) => row(d.title, `Due ${due(d.dueAt, d.dueText)}`)).join("")
    : row("No deadlines detected", "");
  const todoRows = openTodos.length
    ? openTodos.map((t) => row(t.title, t.dueAt ? `Due ${formatWhen(t.dueAt, tz)}` : "")).join("")
    : row("Nothing open", "");

  const aging = groupAging(data.watched, new Date(), tz);
  const ageing = [...aging.upcoming, ...aging.over].slice(0, 8);
  const ageingMeta = (e: (typeof ageing)[number]) => `${senderLabel(e.email.from)} · ${e.state.label}`;
  const ageingRows = ageing.length
    ? ageing.map((e) => row(e.email.subject, ageingMeta(e))).join("")
    : row("Nothing close to a week old", "");

  const priority = data.buckets.find((b) => b.bucket === "priority")?.count ?? 0;
  const subject = `Signal Inbox: ${priority} priority, ${data.deadlines.length} deadline${data.deadlines.length === 1 ? "" : "s"}`;

  const html = `<!doctype html><html><body style="margin:0;background:#efede8;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
  <div style="background:#f8f7f3;border:1px solid #e1ded6;border-radius:16px;padding:24px 26px">
    <div style="font-size:20px;font-weight:700;color:#1f2a2e">Your Signal Inbox digest${user.name ? `, ${esc(user.name)}` : ""}</div>
    ${heading("Buckets")}<table width="100%" cellspacing="0" cellpadding="0">${bucketRows}</table>
    ${heading("Unread and turning a week old")}<table width="100%" cellspacing="0" cellpadding="0">${ageingRows}</table>
    ${heading("Detected deadlines")}<table width="100%" cellspacing="0" cellpadding="0">${deadlineRows}</table>
    ${heading("To-do")}<table width="100%" cellspacing="0" cellpadding="0">${todoRows}</table>
  </div>
</div></body></html>`;

  const text = [
    "Your Signal Inbox digest",
    "",
    "BUCKETS",
    ...(buckets.length ? buckets.map((b) => `- ${BUCKET_LABELS[b.bucket]} (${b.count}): ${b.digest}`) : ["- Nothing new"]),
    "",
    "UNREAD AND TURNING A WEEK OLD",
    ...(ageing.length ? ageing.map((e) => `- ${e.email.subject} (${ageingMeta(e)})`) : ["- Nothing close to a week old"]),
    "",
    "DETECTED DEADLINES",
    ...(data.deadlines.length ? data.deadlines.map((d) => `- ${d.title} (due ${due(d.dueAt, d.dueText)})`) : ["- None"]),
    "",
    "TO-DO",
    ...(openTodos.length ? openTodos.map((t) => `- ${t.title}`) : ["- Nothing open"]),
  ].join("\n");

  return { subject, html, text };
}

export async function sendDigestEmail(user: UserRecord): Promise<{ id: string; to: string }> {
  const to = user.email ?? user.googleEmail;
  if (!to) {
    throw new HttpError(400, "Add a digest email address to your profile first.", "no_email");
  }

  const { subject, html, text } = render(user, await loadDashboard(user));
  const resend = new Resend(requireEnv("RESEND_API_KEY"));
  const { data, error } = await resend.emails.send({
    from: optionalEnv("RESEND_FROM") ?? "Signal Inbox <onboarding@resend.dev>",
    to,
    subject,
    html,
    text,
  });
  if (error || !data) {
    throw new HttpError(502, `Resend could not send the digest: ${error?.message ?? "unknown error"}`, "resend_error");
  }
  return { id: data.id, to };
}
