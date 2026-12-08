import type { Hue } from "./hues";

/**
 * Email templates for everyday corporate writing. Plain data plus two small pure functions:
 * no AI and no network, so a template always reads the same and nothing you type leaves the
 * browser. A template's subject and body hold `{{key}}` blanks; the editor fills them in live.
 */

export type CategoryId =
  | "everyday"
  | "meetings"
  | "deals"
  | "announcements"
  | "requests"
  | "people"
  | "customers"
  | "projects";

export type Tone = "Friendly" | "Neutral" | "Formal";

export interface TemplateField {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
}

export interface EmailTemplate {
  id: string;
  category: CategoryId;
  title: string;
  /** One line on when to use it. */
  blurb: string;
  tone: Tone;
  fields: TemplateField[];
  subject: string;
  body: string;
}

export const CATEGORIES: { id: CategoryId; label: string; blurb: string; hue: Hue }[] = [
  { id: "everyday", label: "Everyday", blurb: "Introductions, thanks, asks and replies", hue: "teal" },
  { id: "meetings", label: "Meetings", blurb: "Invites, agendas, recaps and changes", hue: "aqua" },
  { id: "deals", label: "Deals & sales", blurb: "Outreach, proposals, negotiation, payment", hue: "ice" },
  { id: "announcements", label: "Announcements", blurb: "Formal news to a team or the company", hue: "periwinkle" },
  { id: "requests", label: "Requests & approvals", blurb: "Ask for a decision, access or feedback", hue: "mist" },
  { id: "people", label: "People & HR", blurb: "Welcome, feedback, recognition, resignation", hue: "indigo" },
  { id: "customers", label: "Customers", blurb: "Apologies, welcomes, renewals, reviews", hue: "lagoon" },
  { id: "projects", label: "Projects", blurb: "Status, blockers, extensions, handovers", hue: "cobalt" },
];

/** Filled in from your profile, not from the form. */
export const BUILTIN_LABELS: Record<string, string> = {
  name: "Your name",
  role: "Your role",
  signature: "Your name",
};

const f = (key: string, label: string, placeholder: string, multiline = false): TemplateField => ({
  key,
  label,
  placeholder,
  ...(multiline ? { multiline } : {}),
});

const TO = f("to", "Recipient's name", "Priya");
const BYE = "Best regards,\n{{signature}}";
const THANKS = "Kind regards,\n{{signature}}";

export const TEMPLATES: EmailTemplate[] = [
  // ── Everyday ──────────────────────────────────────────────────────────
  {
    id: "introduce-yourself",
    category: "everyday",
    title: "Introduce yourself",
    blurb: "A first note to someone you have not met.",
    tone: "Friendly",
    fields: [TO, f("context", "How you know of them", "We were both at the logistics summit last week."), f("purpose", "Why you are writing", "I would like to learn how your team handles vendor onboarding")],
    subject: "Introduction: {{name}}",
    body: `Hi {{to}},\n\nI'm {{name}}, {{role}}. {{context}}\n\nI'm reaching out because {{purpose}}. If you have 15 minutes in the next week or two, I would value a short conversation, and I'm happy to work around your schedule.\n\nThank you for your time.\n\n${BYE}`,
  },
  {
    id: "say-thank-you",
    category: "everyday",
    title: "Say thank you",
    blurb: "Recognise help, with the difference it made.",
    tone: "Friendly",
    fields: [TO, f("what", "What they did", "covered the client call while I was out"), f("impact", "What it made possible", "the renewal stayed on schedule")],
    subject: "Thank you, {{to}}",
    body: `Hi {{to}},\n\nThank you for helping me {{what}}. Because of it, {{impact}}.\n\nI really appreciate your time and support, and I'm glad to return the favour whenever you need it.\n\n${BYE}`,
  },
  {
    id: "ask-for-information",
    category: "everyday",
    title: "Ask for information",
    blurb: "A clear question with a date to answer by.",
    tone: "Neutral",
    fields: [TO, f("topic", "Topic", "Q3 vendor contract"), f("need", "What you need", "the signed copy and the current renewal date", true), f("by", "Needed by", "Friday")],
    subject: "Quick question: {{topic}}",
    body: `Hi {{to}},\n\nCould you please send me {{need}}?\n\nI need this by {{by}}. If it is easier to talk it through, I'm glad to do that instead.\n\nThanks in advance,\n{{signature}}`,
  },
  {
    id: "polite-follow-up",
    category: "everyday",
    title: "Polite follow-up",
    blurb: "A gentle nudge when you have had no reply.",
    tone: "Neutral",
    fields: [TO, f("topic", "What it is about", "the budget sign-off"), f("sent", "When you first wrote", "last Tuesday"), f("ask", "What you still need", "a yes or no so we can book the venue")],
    subject: "Following up: {{topic}}",
    body: `Hi {{to}},\n\nI wanted to follow up on my note from {{sent}} about {{topic}}. I know inboxes fill up quickly.\n\nWhen you have a moment, could you let me have {{ask}}? If something is holding it up, tell me and I'll see what I can do.\n\n${THANKS}`,
  },
  {
    id: "apologise-delay",
    category: "everyday",
    title: "Apologise for a delay",
    blurb: "Own it, give a new date, move on.",
    tone: "Neutral",
    fields: [TO, f("topic", "What is late", "the revised forecast"), f("reason", "Short reason", "we are waiting on final numbers from finance"), f("newdate", "New date", "Thursday at noon")],
    subject: "Apologies for the delay: {{topic}}",
    body: `Hi {{to}},\n\nI'm sorry that {{topic}} is late. The reason is that {{reason}}.\n\nYou will have it by {{newdate}}. I'll write sooner if that changes.\n\nThank you for your patience.\n\n${BYE}`,
  },
  {
    id: "decline-politely",
    category: "everyday",
    title: "Decline politely",
    blurb: "Say no kindly and offer something else.",
    tone: "Formal",
    fields: [TO, f("request", "What they asked", "joining the steering committee"), f("reason", "Reason", "my calendar is full until the end of the quarter"), f("alt", "What you can offer", "I can share my notes and review the final draft")],
    subject: "Re: {{request}}",
    body: `Dear {{to}},\n\nThank you for thinking of me for {{request}}. After some thought, I have to decline, because {{reason}}.\n\nWhat I can do instead: {{alt}}. I hope that helps, and I wish the effort every success.\n\n${THANKS}`,
  },
  {
    id: "out-of-office",
    category: "everyday",
    title: "Out-of-office reply",
    blurb: "An automatic reply with a back-up contact.",
    tone: "Neutral",
    fields: [f("back", "Back on", "Monday 15 June"), f("backup", "Who to contact", "Sam Rao (sam@company.com)"), f("urgent", "For urgent matters", "call the front desk on 555 0100")],
    subject: "Out of office until {{back}}",
    body: `Hello,\n\nThank you for your message. I'm out of the office and will be back on {{back}}. I will reply when I return.\n\nFor anything that cannot wait, please contact {{backup}}. For urgent matters, {{urgent}}.\n\n${BYE}`,
  },

  // ── Meetings ──────────────────────────────────────────────────────────
  {
    id: "request-meeting",
    category: "meetings",
    title: "Request a meeting",
    blurb: "Propose a purpose, a length and a few times.",
    tone: "Neutral",
    fields: [TO, f("topic", "Topic", "launch plan for the autumn range"), f("length", "Length", "30 minutes"), f("times", "Times that suit you", "Tue 10:00, Wed 14:00 or Thu 09:30", true)],
    subject: "Meeting request: {{topic}}",
    body: `Hi {{to}},\n\nCould we meet for {{length}} to discuss {{topic}}? These times work for me:\n\n{{times}}\n\nIf none of them suit you, send me a couple of options and I will adjust. I'll send an invite once we agree.\n\n${BYE}`,
  },
  {
    id: "meeting-agenda",
    category: "meetings",
    title: "Send an agenda",
    blurb: "Tell people what to expect and what to prepare.",
    tone: "Neutral",
    fields: [f("to", "Greeting", "all"), f("topic", "Meeting", "Weekly planning"), f("when", "When and where", "Thursday 10:00, Room 4 / video link"), f("items", "Agenda items", "1. Last week's results\n2. Launch risks\n3. Owners for next steps", true), f("prep", "What to prepare", "please bring your latest numbers")],
    subject: "Agenda: {{topic}}, {{when}}",
    body: `Hi {{to}},\n\nHere is the agenda for {{topic}} on {{when}}:\n\n{{items}}\n\nTo prepare: {{prep}}. If you want to add an item, reply before the meeting.\n\n${BYE}`,
  },
  {
    id: "reschedule-meeting",
    category: "meetings",
    title: "Reschedule a meeting",
    blurb: "Move it without losing goodwill.",
    tone: "Neutral",
    fields: [TO, f("topic", "Meeting", "budget review"), f("original", "Original time", "Wednesday at 15:00"), f("reason", "Reason", "a client call has run over"), f("times", "New options", "Thu 11:00 or Fri 09:00", true)],
    subject: "Rescheduling: {{topic}}",
    body: `Hi {{to}},\n\nI'm sorry, but I need to move our {{topic}} meeting from {{original}}, because {{reason}}.\n\nWould one of these work instead?\n\n{{times}}\n\nThank you for being flexible.\n\n${BYE}`,
  },
  {
    id: "meeting-recap",
    category: "meetings",
    title: "Meeting recap and actions",
    blurb: "Decisions, owners and dates in one place.",
    tone: "Neutral",
    fields: [f("to", "Greeting", "team"), f("topic", "Meeting", "Vendor selection"), f("decisions", "Decisions made", "We will go with Vendor B, starting 1 July.", true), f("actions", "Actions and owners", "Priya: send the contract by Friday\nSam: book onboarding for 3 July", true), f("next", "Next meeting", "Thursday 10:00")],
    subject: "Recap: {{topic}}",
    body: `Hi {{to}},\n\nThank you for your time today. A short recap of {{topic}}.\n\nDecisions:\n{{decisions}}\n\nActions:\n{{actions}}\n\nOur next meeting is {{next}}. Reply if I have missed or misstated anything.\n\n${BYE}`,
  },
  {
    id: "cancel-meeting",
    category: "meetings",
    title: "Cancel a meeting",
    blurb: "Short, clear, with the next step.",
    tone: "Neutral",
    fields: [f("to", "Greeting", "all"), f("topic", "Meeting", "Monday design sync"), f("when", "Original time", "Monday at 10:00"), f("next", "What happens next", "I'll share the notes in writing by end of day")],
    subject: "Cancelled: {{topic}}",
    body: `Hi {{to}},\n\nThe {{topic}} meeting planned for {{when}} is cancelled. {{next}}.\n\nSorry for the short notice, and thank you for understanding.\n\n${BYE}`,
  },
  {
    id: "thanks-after-meeting",
    category: "meetings",
    title: "Thank you after a meeting",
    blurb: "A same-day note that locks in next steps.",
    tone: "Friendly",
    fields: [TO, f("topic", "What you discussed", "the partnership proposal"), f("takeaway", "Your main takeaway", "your focus on faster onboarding"), f("next", "Next step", "I'll send the draft terms by Wednesday")],
    subject: "Thank you for your time today",
    body: `Hi {{to}},\n\nThank you for meeting with me about {{topic}}. What stayed with me most was {{takeaway}}.\n\nAs agreed, {{next}}. Please tell me if you would like to change anything before then.\n\n${BYE}`,
  },

  // ── Deals & sales ─────────────────────────────────────────────────────
  {
    id: "cold-outreach",
    category: "deals",
    title: "Cold outreach",
    blurb: "A short first note built on something specific.",
    tone: "Friendly",
    fields: [TO, f("company", "Their company", "Northwind"), f("noticed", "What you noticed", "you are opening a second warehouse in Leeds"), f("value", "What you can do for them", "cut dispatch errors by about a third"), f("cta", "What you want", "a 20 minute call next week")],
    subject: "A quick idea for {{company}}",
    body: `Hi {{to}},\n\nI saw that {{noticed}}. Teams in that position often tell us the hardest part is keeping orders accurate while volumes grow.\n\nWe help companies {{value}}. Would you be open to {{cta}}? If it is not a priority now, say so and I'll leave you in peace.\n\n${BYE}`,
  },
  {
    id: "send-proposal",
    category: "deals",
    title: "Send a proposal",
    blurb: "Cover note with scope, price and a deadline.",
    tone: "Formal",
    fields: [TO, f("project", "Project", "Warehouse scanning rollout"), f("scope", "Scope in one or two lines", "Hardware, installation and training for 40 users", true), f("price", "Price", "USD 48,000, fixed"), f("valid", "Valid until", "30 June")],
    subject: "Proposal: {{project}}",
    body: `Dear {{to}},\n\nThank you for the time you gave us. Please find attached our proposal for {{project}}.\n\nIn summary:\n{{scope}}\n\nInvestment: {{price}}. The proposal is valid until {{valid}}.\n\nI would be glad to walk you through it, or to answer questions from your team. Tell me when suits you.\n\n${THANKS}`,
  },
  {
    id: "follow-up-proposal",
    category: "deals",
    title: "Follow up on a proposal",
    blurb: "A low-pressure check-in that offers help.",
    tone: "Neutral",
    fields: [TO, f("project", "Project", "Warehouse scanning rollout"), f("sent", "When you sent it", "10 June"), f("help", "What you can offer", "a call with our implementation lead")],
    subject: "Checking in on our proposal: {{project}}",
    body: `Hi {{to}},\n\nI'm following up on the proposal for {{project}} that I sent on {{sent}}. Have you had a chance to look at it?\n\nIf questions have come up, I can offer {{help}}. And if the timing has changed, I would like to know, so that I plan around what you need.\n\n${BYE}`,
  },
  {
    id: "negotiate-terms",
    category: "deals",
    title: "Negotiate terms",
    blurb: "Counter one point firmly and constructively.",
    tone: "Formal",
    fields: [TO, f("project", "Deal", "Annual support agreement"), f("point", "The term you want to change", "the 60 day payment window"), f("offer", "What you propose", "payment within 30 days, with a 2% discount"), f("why", "Why it works for both sides", "it improves our cash planning and costs you nothing extra")],
    subject: "Re: {{project}}: proposed adjustment",
    body: `Dear {{to}},\n\nThank you for the draft for {{project}}. We are aligned on most of it, and I'd like to raise one point: {{point}}.\n\nOur proposal is {{offer}}. We believe this works for both sides, because {{why}}.\n\nCould we speak this week to settle it? I'm confident we can close quickly.\n\n${THANKS}`,
  },
  {
    id: "close-deal",
    category: "deals",
    title: "Confirm the deal",
    blurb: "Thank them and set out the first steps.",
    tone: "Friendly",
    fields: [TO, f("project", "Deal", "Annual support agreement"), f("start", "Start date", "1 July"), f("steps", "First steps", "1. We send the signed copy today\n2. Your team gets login details on 28 June\n3. Kick-off call on 1 July", true)],
    subject: "Next steps: {{project}}",
    body: `Hi {{to}},\n\nThank you. We are delighted to confirm {{project}}, starting {{start}}.\n\nHere is what happens next:\n\n{{steps}}\n\nIf anything changes on your side, tell me and I will adjust. We are looking forward to working together.\n\n${BYE}`,
  },
  {
    id: "payment-reminder",
    category: "deals",
    title: "Payment reminder",
    blurb: "Courteous, specific and easy to act on.",
    tone: "Formal",
    fields: [TO, f("invoice", "Invoice number", "INV-2041"), f("amount", "Amount", "USD 6,400"), f("due", "Due date", "5 June"), f("how", "How to pay", "bank transfer to the details on the invoice")],
    subject: "Reminder: invoice {{invoice}}",
    body: `Dear {{to}},\n\nThis is a friendly reminder that invoice {{invoice}} for {{amount}} was due on {{due}}. If you have already paid, thank you, and please ignore this note.\n\nYou can pay by {{how}}. If there is a problem with the invoice, tell me and I'll sort it out straight away.\n\n${THANKS}`,
  },

  // ── Announcements ─────────────────────────────────────────────────────
  {
    id: "announce-new-hire",
    category: "announcements",
    title: "Announce a new hire",
    blurb: "Introduce a joiner to the team.",
    tone: "Friendly",
    fields: [f("person", "New joiner", "Aisha Khan"), f("jobrole", "Their role", "Senior Data Analyst"), f("start", "Start date", "Monday 8 June"), f("about", "A line about them", "Aisha joins us from Meridian, where she built the reporting team.", true)],
    subject: "Please welcome {{person}}",
    body: `Dear colleagues,\n\nI'm pleased to share that {{person}} will join us as {{jobrole}}, starting {{start}}.\n\n{{about}}\n\nPlease say hello when you see {{person}}, and help them settle in during the first weeks.\n\n${BYE}`,
  },
  {
    id: "announce-promotion",
    category: "announcements",
    title: "Announce a promotion",
    blurb: "Say what was earned and what changes.",
    tone: "Formal",
    fields: [f("person", "Person", "Marcus Lee"), f("newrole", "New role", "Head of Operations"), f("earned", "What earned it", "leading the migration that cut delivery times by 20%", true), f("start", "Effective from", "1 July")],
    subject: "Congratulations to {{person}}",
    body: `Dear colleagues,\n\nI'm delighted to announce that {{person}} will become {{newrole}}, effective {{start}}.\n\nThis recognises {{earned}}. {{person}} has earned the trust of everyone who works with them.\n\nPlease join me in congratulating {{person}}.\n\n${BYE}`,
  },
  {
    id: "announce-policy",
    category: "announcements",
    title: "Announce a policy change",
    blurb: "What changes, from when, and why.",
    tone: "Formal",
    fields: [f("policy", "Policy", "Remote work policy"), f("date", "Effective date", "1 September"), f("change", "What changes", "Staff may work remotely up to three days a week.", true), f("why", "Why", "to support focus time and reduce commuting"), f("contact", "Questions to", "people@company.com")],
    subject: "Update: {{policy}}, effective {{date}}",
    body: `Dear colleagues,\n\nFrom {{date}}, we are updating our {{policy}}.\n\nWhat changes:\n{{change}}\n\nWhy: {{why}}.\n\nIf you have questions, please write to {{contact}}. We will share a short FAQ in the coming days.\n\n${THANKS}`,
  },
  {
    id: "announce-org-change",
    category: "announcements",
    title: "Announce an organisational change",
    blurb: "A calm, complete note on a restructure.",
    tone: "Formal",
    fields: [f("change", "The change", "Customer Success will now report to the COO"), f("date", "Effective date", "15 July"), f("means", "What it means for people", "Reporting lines change; roles and locations stay the same.", true), f("contact", "Who to ask", "your manager or people@company.com")],
    subject: "Important update: organisational change",
    body: `Dear colleagues,\n\nI'm writing to share a change to how we are organised: {{change}}, effective {{date}}.\n\nWhat this means for you:\n{{means}}\n\nI know change raises questions. Please speak to {{contact}}, and we will hold an open session so that you can ask them directly.\n\n${THANKS}`,
  },
  {
    id: "announce-launch",
    category: "announcements",
    title: "Announce a product launch",
    blurb: "Lead with the benefit, then the details.",
    tone: "Friendly",
    fields: [f("product", "Product", "Signal Reports"), f("what", "What it does", "turns raw sales data into a weekly summary in one click"), f("benefit", "Why it matters", "managers save about two hours a week", true), f("link", "Where to learn more", "intranet.company.com/signal-reports")],
    subject: "Introducing {{product}}",
    body: `Hello everyone,\n\nToday we launch {{product}}. It {{what}}.\n\nWhy it matters: {{benefit}}.\n\nYou can read more and try it here: {{link}}. Tell us what you think, because your feedback shapes what we build next.\n\n${BYE}`,
  },
  {
    id: "announce-closure",
    category: "announcements",
    title: "Announce an office closure",
    blurb: "Dates, reason and who covers urgent needs.",
    tone: "Neutral",
    fields: [f("dates", "Dates", "24 to 26 December"), f("reason", "Reason", "the winter holiday"), f("cover", "Urgent cover", "the on-call line, 555 0199"), f("reopen", "Reopens", "Monday 29 December")],
    subject: "Office closed {{dates}}",
    body: `Dear colleagues,\n\nOur offices will be closed {{dates}} for {{reason}}, and will reopen on {{reopen}}.\n\nFor anything urgent while we are closed, please use {{cover}}. Please also set your out-of-office reply before you leave.\n\nThank you for your work this year.\n\n${BYE}`,
  },

  // ── Requests & approvals ──────────────────────────────────────────────
  {
    id: "request-approval",
    category: "requests",
    title: "Request approval",
    blurb: "Make it easy to say yes: cost, reason, deadline.",
    tone: "Formal",
    fields: [TO, f("request", "What you need approved", "a team workshop on 18 June"), f("cost", "Cost or impact", "USD 2,400, from the training budget"), f("why", "Why it is worth it", "the team will cut onboarding time for new vendors", true), f("by", "Decision needed by", "Friday 5 June")],
    subject: "Approval requested: {{request}}",
    body: `Dear {{to}},\n\nI'd like your approval for {{request}}.\n\nCost or impact: {{cost}}.\n\nWhy: {{why}}.\n\nI'd need a decision by {{by}}. I'm glad to share more detail or adjust the plan if you prefer.\n\n${THANKS}`,
  },
  {
    id: "request-leave",
    category: "requests",
    title: "Request time off",
    blurb: "Dates, cover and a clear handover.",
    tone: "Neutral",
    fields: [TO, f("dates", "Dates", "9 to 13 July"), f("cover", "Who covers", "Sam will cover urgent client questions"), f("handover", "How you will prepare", "I'll finish the Q2 report before I leave")],
    subject: "Leave request: {{dates}}",
    body: `Hi {{to}},\n\nI'd like to request leave from {{dates}}.\n\nCover: {{cover}}. Before I go, {{handover}}.\n\nPlease let me know if these dates cause a problem. Thank you.\n\n${BYE}`,
  },
  {
    id: "request-feedback",
    category: "requests",
    title: "Ask for feedback",
    blurb: "Point them to what you want a view on.",
    tone: "Friendly",
    fields: [TO, f("work", "The work", "the draft customer onboarding guide"), f("focus", "What to look at", "whether the first three steps are clear", true), f("by", "Feedback by", "next Wednesday")],
    subject: "Could I get your feedback on {{work}}?",
    body: `Hi {{to}},\n\nI'd value your view on {{work}}. In particular, could you tell me {{focus}}?\n\nIf you can reply by {{by}}, I can include your comments before the next version. Short, direct notes are perfect.\n\nThank you.\n\n${BYE}`,
  },
  {
    id: "request-access",
    category: "requests",
    title: "Request system access",
    blurb: "What, why, for how long.",
    tone: "Neutral",
    fields: [TO, f("system", "System or folder", "the Finance shared drive"), f("why", "Why you need it", "to prepare the quarterly forecast"), f("level", "Access level and duration", "view-only until 30 September")],
    subject: "Access request: {{system}}",
    body: `Hi {{to}},\n\nCould you please give me access to {{system}}? I need it {{why}}.\n\nAccess level and duration: {{level}}. My manager can confirm if needed.\n\nThank you.\n\n${BYE}`,
  },

  // ── People & HR ───────────────────────────────────────────────────────
  {
    id: "welcome-joiner",
    category: "people",
    title: "Welcome a new joiner",
    blurb: "A first-week note that removes the nerves.",
    tone: "Friendly",
    fields: [TO, f("company", "Company", "Northwind"), f("start", "Start day and time", "Monday at 09:30"), f("plan", "First-day plan", "1. Meet your buddy\n2. Set up your laptop\n3. Team lunch at 12:30", true), f("buddy", "Their buddy", "Neha Rao")],
    subject: "Welcome to {{company}}, {{to}}",
    body: `Hi {{to}},\n\nWelcome to {{company}}. We're delighted you are joining us, and I'm looking forward to your start on {{start}}.\n\nYour first day:\n{{plan}}\n\nYour buddy is {{buddy}}, who will answer the small questions. Please write to me with anything before you start.\n\n${BYE}`,
  },
  {
    id: "give-feedback",
    category: "people",
    title: "Give constructive feedback",
    blurb: "One strength, one change, one next step.",
    tone: "Neutral",
    fields: [TO, f("work", "The work", "the client presentation"), f("strength", "What worked", "your clear story and the way you handled questions"), f("change", "What to change", "keep the data slides to one idea each"), f("next", "Next step", "let's review the next draft together on Tuesday")],
    subject: "Feedback on {{work}}",
    body: `Hi {{to}},\n\nThank you for {{work}}. Here is my feedback.\n\nWhat worked well: {{strength}}.\n\nOne thing to change: {{change}}.\n\nNext step: {{next}}. You are doing strong work, and I'm glad to help you build on it.\n\n${BYE}`,
  },
  {
    id: "recognise-work",
    category: "people",
    title: "Recognise great work",
    blurb: "Specific praise that people remember.",
    tone: "Friendly",
    fields: [TO, f("work", "What they did", "the migration to the new billing system"), f("impact", "The result", "we closed the month two days early")],
    subject: "Great work on {{work}}",
    body: `Hi {{to}},\n\nI wanted to say thank you for {{work}}. The result was that {{impact}}, and that came from your care and effort.\n\nI have shared this with the wider team as well. Well done.\n\n${BYE}`,
  },
  {
    id: "resignation",
    category: "people",
    title: "Resignation letter",
    blurb: "Professional, brief and ready for handover.",
    tone: "Formal",
    fields: [TO, f("last", "Last working day", "Friday 31 July"), f("thanks", "What you are grateful for", "the trust and the chances to grow I have had here"), f("handover", "Handover offer", "I will document my projects and train my successor")],
    subject: "Resignation: {{name}}",
    body: `Dear {{to}},\n\nI'm writing to resign from my position as {{role}}. My last working day will be {{last}}.\n\nThank you for {{thanks}}. During my notice period, {{handover}}, so that the move is smooth for the team.\n\nI would be glad to talk about the handover whenever suits you.\n\n${THANKS}`,
  },

  // ── Customers ─────────────────────────────────────────────────────────
  {
    id: "apologise-issue",
    category: "customers",
    title: "Apologise for an issue",
    blurb: "Acknowledge, fix, and say what changes.",
    tone: "Formal",
    fields: [TO, f("issue", "What went wrong", "your order shipped to the wrong address"), f("fix", "How you are fixing it", "a replacement is on its way by express courier"), f("prevent", "What changes", "we now check every address by phone for large orders")],
    subject: "We're sorry about {{issue}}",
    body: `Dear {{to}},\n\nI'm sorry that {{issue}}. That is not the standard we aim for, and I understand the trouble it caused.\n\nHere is what we are doing: {{fix}}. To prevent it happening again, {{prevent}}.\n\nPlease reply directly to me if there is anything else we can do.\n\n${THANKS}`,
  },
  {
    id: "welcome-customer",
    category: "customers",
    title: "Welcome a new customer",
    blurb: "Set up the first steps and who to call.",
    tone: "Friendly",
    fields: [TO, f("company", "Your company", "Northwind"), f("steps", "First steps", "1. Sign in with the link below\n2. Invite your team\n3. Book your setup call", true), f("contact", "Who to contact", "support@northwind.com")],
    subject: "Welcome to {{company}}",
    body: `Hi {{to}},\n\nWelcome to {{company}}, and thank you for choosing us. Here is how to get started:\n\n{{steps}}\n\nIf you need anything, write to {{contact}}. We will reply quickly.\n\n${BYE}`,
  },
  {
    id: "renewal-reminder",
    category: "customers",
    title: "Renewal reminder",
    blurb: "A timely, benefit-led reminder.",
    tone: "Neutral",
    fields: [TO, f("product", "Product or plan", "Business plan"), f("date", "Renewal date", "30 June"), f("value", "What they get", "uninterrupted access for all 25 users and priority support")],
    subject: "Your {{product}} renews on {{date}}",
    body: `Hi {{to}},\n\nA quick reminder that your {{product}} renews on {{date}}. Renewing gives you {{value}}.\n\nNo action is needed if you would like to continue. If you want to change your plan, tell me before {{date}} and I will handle it.\n\n${THANKS}`,
  },

  // ── Projects ──────────────────────────────────────────────────────────
  {
    id: "status-update",
    category: "projects",
    title: "Project status update",
    blurb: "Status, progress, risks and next steps.",
    tone: "Neutral",
    fields: [f("to", "Greeting", "all"), f("project", "Project", "Website relaunch"), f("status", "Status", "On track"), f("done", "Progress this week", "Design signed off\nCheckout tests passing", true), f("risk", "Risks or blockers", "Payment provider approval is still pending"), f("next", "Next week", "Content migration and load testing", true)],
    subject: "Status update: {{project}}, {{status}}",
    body: `Hi {{to}},\n\nHere is the update for {{project}}. Status: {{status}}.\n\nProgress:\n{{done}}\n\nRisks and blockers: {{risk}}.\n\nNext week:\n{{next}}\n\nTell me if you want more detail on anything.\n\n${BYE}`,
  },
  {
    id: "escalate-blocker",
    category: "projects",
    title: "Escalate a blocker",
    blurb: "Raise it early with impact and a clear ask.",
    tone: "Formal",
    fields: [TO, f("issue", "The blocker", "the data feed from the vendor has been down since Monday"), f("impact", "The impact", "the launch will slip by a week if it is not fixed by Friday", true), f("ask", "What you need", "a call with the vendor's account lead today"), f("by", "Needed by", "end of day Wednesday")],
    subject: "Escalation: {{issue}}",
    body: `Dear {{to}},\n\nI need your help with a blocker: {{issue}}.\n\nImpact: {{impact}}.\n\nWhat I need from you: {{ask}}, by {{by}}.\n\nWhat we have tried so far is in the ticket, and I can send the full history. Thank you for looking at this quickly.\n\n${THANKS}`,
  },
  {
    id: "request-extension",
    category: "projects",
    title: "Request a deadline extension",
    blurb: "Ask early, give the reason and a firm new date.",
    tone: "Neutral",
    fields: [TO, f("task", "Deliverable", "the vendor analysis"), f("current", "Current deadline", "Friday 12 June"), f("newdate", "Proposed new date", "Wednesday 17 June"), f("reason", "Reason", "two interviews had to be rescheduled")],
    subject: "Request to extend: {{task}}",
    body: `Hi {{to}},\n\nI'd like to ask for more time on {{task}}. It is due on {{current}}, and I'd like to deliver it on {{newdate}}, because {{reason}}.\n\nI'm telling you now so that you can plan around it. I'll share what I have so far on the original date, so that you can see progress.\n\nThank you for considering it.\n\n${BYE}`,
  },
  {
    id: "handover-notes",
    category: "projects",
    title: "Handover notes",
    blurb: "Everything the next person needs to carry on.",
    tone: "Neutral",
    fields: [TO, f("work", "What you are handing over", "the supplier onboarding programme"), f("state", "Where it stands", "Three of five suppliers are live; the other two need contracts", true), f("contacts", "Key contacts", "Aisha (legal), Marcus (finance)"), f("dates", "Dates to watch", "Contracts due 20 June; audit on 2 July")],
    subject: "Handover: {{work}}",
    body: `Hi {{to}},\n\nHere are my handover notes for {{work}}.\n\nWhere it stands:\n{{state}}\n\nKey contacts: {{contacts}}.\n\nDates to watch: {{dates}}.\n\nI'm available for questions until my last day, and I'm glad to do a walkthrough call.\n\n${BYE}`,
  },
];

// ── Filling a template in ───────────────────────────────────────────────

export interface Segment {
  text: string;
  /** "text" is the template's own wording; "filled" came from you; "blank" is still a [placeholder]. */
  kind: "text" | "filled" | "blank";
}

const TOKEN = /\{\{(\w+)\}\}/g;

/** Labels for every blank in a template, including the ones filled from your profile. */
export function labelsFor(template: EmailTemplate): Record<string, string> {
  const labels: Record<string, string> = { ...BUILTIN_LABELS };
  for (const field of template.fields) labels[field.key] = field.label;
  return labels;
}

/** Split text into runs so the preview can mark what is filled and what is still missing. */
export function segments(text: string, values: Record<string, string>, labels: Record<string, string>): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) out.push({ text: text.slice(last, index), kind: "text" });
    const value = (values[match[1]] ?? "").trim();
    out.push(value ? { text: value, kind: "filled" } : { text: `[${labels[match[1]] ?? match[1]}]`, kind: "blank" });
    last = index + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), kind: "text" });
  return out;
}

/** The finished text, as it will be copied or sent. Missing values stay as [Label]. */
export function fillText(text: string, values: Record<string, string>, labels: Record<string, string>): string {
  return segments(text, values, labels)
    .map((s) => s.text)
    .join("");
}

/**
 * How many different blanks are still empty. A blank used in several places (your name in the
 * subject, the greeting and the signature) counts once, as it is one box to fill in.
 */
export function countBlanks(template: EmailTemplate, values: Record<string, string>): number {
  const labels = labelsFor(template);
  const missing = new Set(
    [template.subject, template.body]
      .flatMap((text) => segments(text, values, labels))
      .filter((s) => s.kind === "blank")
      .map((s) => s.text),
  );
  return missing.size;
}

/**
 * Links that open a draft: Gmail's compose page and a mailto: address. Line breaks are sent as
 * CRLF, which is what mail clients expect in a mailto body. Nothing is sent by either link.
 */
export function composeLinks(to: string, subject: string, body: string): { gmail: string; mailto: string } {
  const crlf = body.replace(/\r?\n/g, "\r\n");
  const enc = encodeURIComponent;
  return {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to)}&su=${enc(subject)}&body=${enc(body)}`,
    mailto: `mailto:${enc(to)}?subject=${enc(subject)}&body=${enc(crlf)}`,
  };
}

/** A search over title, blurb, category and tone. Every word you type must appear somewhere. */
export function matchesQuery(template: EmailTemplate, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const category = CATEGORIES.find((c) => c.id === template.category)?.label ?? "";
  const haystack = `${template.title} ${template.blurb} ${category} ${template.tone}`.toLowerCase();
  return words.every((w) => haystack.includes(w));
}
