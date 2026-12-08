// Emoji and stickers for the app's text boxes. Plain data plus two pure helpers, so the picker
// stays small and the logic can be tested without a browser. No Node-only imports.

import type { Hue } from "./hues";

export interface Emoji {
  char: string;
  /** Lower-case words the search matches, the first being its name. */
  words: string;
}

export interface EmojiGroup {
  id: string;
  label: string;
  /** The emoji shown on the group's tab. */
  icon: string;
  emojis: Emoji[];
}

/** "😀 grinning happy" -> { char: "😀", words: "grinning happy" }. Every entry is one visible emoji. */
function parse(lines: string): Emoji[] {
  return lines
    .trim()
    .split("\n")
    .map((line) => {
      const [char, ...rest] = line.trim().split(" ");
      return { char, words: rest.join(" ").toLowerCase() };
    });
}

export const EMOJI_GROUPS: EmojiGroup[] = [
  {
    id: "smileys",
    label: "Smileys",
    icon: "😀",
    emojis: parse(`
😀 grinning happy
😃 smile happy
😄 smile laugh
😁 beaming grin
😆 laugh
😅 sweat relief phew
😂 joy tears laugh
🤣 rofl rolling laugh
🙂 slight smile
🙃 upside down
😉 wink
😊 blush happy
😇 angel halo innocent
🥰 love hearts
😍 heart eyes love
🤩 star struck wow
😘 kiss
😋 yum tasty
😎 cool sunglasses
🤓 nerd
🧐 monocle curious
🤔 thinking hmm
🤗 hug
🤭 oops giggle
😌 relieved calm
😴 sleep tired
🥱 yawn bored
🤯 mind blown
🥳 party celebrate
😬 awkward grimace
🙄 eye roll
😢 sad cry
😭 sob crying
😤 frustrated huff
😡 angry
🥹 touched grateful
😮 surprised
😱 shocked scream
🤒 sick ill
`),
  },
  {
    id: "people",
    label: "Hands",
    icon: "👍",
    emojis: parse(`
👍 thumbs up yes approve like
👎 thumbs down no dislike
👏 clap applause bravo
🙌 raised hands celebrate hooray
🤝 handshake deal agreement
🙏 thanks please pray
💪 strong muscle effort
👌 ok perfect
✌️ peace victory
🤞 fingers crossed luck
👋 wave hello goodbye
🫶 heart hands love
👀 eyes look review
🧠 brain smart
☝️ point up
👉 point right
👈 point left
✍️ writing sign
`),
  },
  {
    id: "work",
    label: "Work",
    icon: "💼",
    emojis: parse(`
💼 briefcase work business
📊 chart bar report
📈 growth up trend increase
📉 decline down trend decrease
📅 calendar date
📆 calendar tear off
🗓️ spiral calendar schedule
📌 pin pinned
📍 location pin place
📎 paperclip attachment attached
📝 memo note write
✏️ pencil edit
📧 email mail
📨 incoming envelope
📩 envelope arrow sent
📞 phone call
💻 laptop computer
🖥️ desktop computer
🔒 lock secure private
🔑 key access
🧾 receipt invoice
💰 money bag budget
💳 credit card payment
🏢 office building company
📁 folder
📂 open folder
🗂️ dividers files
📋 clipboard checklist
🔍 search magnifier find
📣 megaphone announce
📢 loudspeaker announcement
💬 speech chat comment
🗒️ notepad
⏱️ stopwatch timer
🛠️ tools fix
🧩 puzzle piece
📦 package delivery
🚚 truck shipping
✈️ airplane travel flight
`),
  },
  {
    id: "celebrate",
    label: "Celebrate",
    icon: "🎉",
    emojis: parse(`
🎉 party popper congratulations
🎊 confetti
🎈 balloon
🎁 gift present
🏆 trophy win winner
🥇 gold medal first
🏅 medal
🌟 glowing star
⭐ star
✨ sparkles
🔥 fire hot urgent
🚀 rocket launch
💡 idea light bulb
🎯 target goal bullseye
💯 hundred perfect
🎶 music notes
🍾 champagne
🥂 cheers toast
👑 crown
💎 gem
🌈 rainbow
`),
  },
  {
    id: "status",
    label: "Status",
    icon: "✅",
    emojis: parse(`
✅ check done complete
☑️ checked box
✔️ check mark
❌ cross no wrong
⚠️ warning caution heads up
❗ exclamation important
❓ question
⏰ alarm clock time
⏳ hourglass waiting
⌛ hourglass done
🔔 bell notification
🔕 muted silent
🆗 ok
🆕 new
🔄 refresh sync
🔁 repeat
➡️ right arrow next
⬆️ up arrow
⬇️ down arrow
↩️ reply return
➕ plus add
➖ minus remove
🚫 prohibited no
🔴 red circle
🟠 orange circle
🟡 yellow circle
🟢 green circle
🔵 blue circle
💤 zzz sleep
❤️ red heart love
🧡 orange heart
💙 blue heart
💚 green heart
💜 purple heart
🖤 black heart
`),
  },
  {
    id: "fun",
    label: "Fun",
    icon: "☕",
    emojis: parse(`
☕ coffee
🍕 pizza
🍪 cookie
🍎 apple
🌞 sun sunny
🌙 moon night
🌸 blossom flower
🍀 clover luck
🌿 herb plant
🌳 tree
🐶 dog
🐱 cat
🦄 unicorn
🐝 bee busy
⚡ lightning fast energy
🌧️ rain
❄️ snow cold
🏖️ beach vacation holiday
🏠 home house
🚗 car drive
`),
  },
];

/** Every emoji in every group, for searching. */
const ALL: Emoji[] = EMOJI_GROUPS.flatMap((g) => g.emojis);

/** Emoji whose name or words contain every word of the query. An empty query matches nothing. */
export function searchEmoji(query: string): Emoji[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  return ALL.filter((e) => terms.every((t) => e.words.includes(t) || e.char === t));
}

export interface Sticker {
  id: string;
  emoji: string;
  label: string;
  hue: Hue;
}

/** A sticker is inserted as plain text ("🔥 URGENT "), so it survives copy, Gmail and Calendar. */
export const STICKERS: Sticker[] = [
  { id: "urgent", emoji: "🔥", label: "URGENT", hue: "alert" },
  { id: "done", emoji: "✅", label: "DONE", hue: "teal" },
  { id: "priority", emoji: "⭐", label: "PRIORITY", hue: "periwinkle" },
  { id: "pinned", emoji: "📌", label: "PINNED", hue: "indigo" },
  { id: "idea", emoji: "💡", label: "IDEA", hue: "moss" },
  { id: "thanks", emoji: "🎉", label: "THANK YOU!", hue: "aqua" },
  { id: "review", emoji: "👀", label: "NEEDS REVIEW", hue: "cobalt" },
  { id: "deadline", emoji: "⏰", label: "DEADLINE", hue: "alert" },
  { id: "deal", emoji: "🤝", label: "DEAL CLOSED", hue: "teal" },
  { id: "meeting", emoji: "📅", label: "MEETING", hue: "ice" },
  { id: "attached", emoji: "📎", label: "ATTACHED", hue: "mist" },
  { id: "launch", emoji: "🚀", label: "LAUNCH", hue: "cobalt" },
  { id: "question", emoji: "❓", label: "QUESTION", hue: "lagoon" },
  { id: "approved", emoji: "👍", label: "APPROVED", hue: "moss" },
  { id: "please", emoji: "🙏", label: "PLEASE", hue: "periwinkle" },
  { id: "headsup", emoji: "⚠️", label: "HEADS UP", hue: "alert" },
  { id: "announce", emoji: "📣", label: "ANNOUNCEMENT", hue: "indigo" },
  { id: "talk", emoji: "💬", label: "LET'S TALK", hue: "aqua" },
  { id: "goal", emoji: "🎯", label: "GOAL", hue: "lagoon" },
  { id: "greatwork", emoji: "🏆", label: "GREAT WORK", hue: "steel" },
];

/** What a sticker puts in a text box: the emoji, its label and a trailing space to keep typing. */
export function stickerText(sticker: Sticker): string {
  return `${sticker.emoji} ${sticker.label} `;
}

/**
 * Put `insert` where the cursor is, replacing any selected text. Returns the new value and where the
 * cursor should go, or null when the result would be longer than `maxLength` (nothing is cut off).
 */
export function spliceAtSelection(
  value: string,
  selectionStart: number | null,
  selectionEnd: number | null,
  insert: string,
  maxLength?: number,
): { value: string; caret: number } | null {
  const start = Math.min(Math.max(selectionStart ?? value.length, 0), value.length);
  const end = Math.min(Math.max(selectionEnd ?? start, start), value.length);
  const head = value.slice(0, start);
  const tail = value.slice(end);
  // A sticker is text that ends in a space. It gets a space before it when it would touch a word, and
  // loses its own trailing space when one is already there, so spacing stays even.
  const sticker = insert.endsWith(" ");
  const lead = sticker && head.length > 0 && !/\s$/.test(head) ? " " : "";
  const body = sticker && /^\s/.test(tail) ? insert.slice(0, -1) : insert;
  const text = lead + body;
  const next = head + text + tail;
  if (maxLength !== undefined && next.length > maxLength) return null;
  return { value: next, caret: start + text.length };
}

/** Recently used emoji, newest first, without repeats. */
export function pushRecent(recent: string[], char: string, limit = 16): string[] {
  return [char, ...recent.filter((c) => c !== char)].slice(0, limit);
}
