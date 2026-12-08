"use client";

import { ArrowUp, Loader2, Mic, Sparkles, Square, Volume2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";

export type BriefingState = "idle" | "loading" | "speaking";

/**
 * Voice AI bar: mic button (Web Speech API), a typed fallback for the same
 * commands, and a Briefing button. Commands are interpreted server-side by Gemini.
 */
export function VoiceBar({
  busy,
  briefing,
  reply,
  needsGesture,
  onCommand,
  onBriefing,
}: {
  busy: boolean;
  briefing: BriefingState;
  reply: string | null;
  needsGesture: boolean;
  /** `viaVoice` is true when the text came from the microphone. */
  onCommand: (text: string, viaVoice: boolean) => void;
  onBriefing: () => void;
}) {
  const [text, setText] = useState("");
  const mic = useSpeechRecognition((transcript) => {
    setText("");
    onCommand(transcript, true);
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const command = text.trim();
    if (!command || busy) return;
    setText("");
    onCommand(command, false);
  };

  const status =
    mic.error ??
    (needsGesture ? "Your browser needs a click first: tap anywhere to hear the briefing." : null) ??
    reply;

  return (
    <section className="card card-wash hue hue-ice p-4" aria-label="Voice assistant">
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={mic.listening ? mic.stop : mic.start}
          disabled={!mic.supported || busy}
          aria-label={mic.listening ? "Stop listening" : "Speak a command"}
          aria-pressed={mic.listening}
          title={mic.supported ? "Speak a command" : "Voice input is not supported in this browser. Type instead."}
          className={`btn btn-icon h-11 w-11 shrink-0 !rounded-full ${mic.listening ? "btn-accent mic-listening" : ""}`}
        >
          <Mic size={18} aria-hidden />
        </button>

        <input
          value={mic.listening ? mic.interim : text}
          onChange={(e) => setText(e.target.value)}
          readOnly={mic.listening}
          placeholder={mic.listening ? "Listening…" : "Tell me what to do"}
          aria-label="Voice or text command"
          className="field min-w-40 flex-1 basis-40 !py-2.5"
        />

        <button
          type="submit"
          disabled={!text.trim() || busy || mic.listening}
          aria-label="Run command"
          className="btn btn-icon h-10 w-10 shrink-0"
        >
          {busy ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <ArrowUp size={17} aria-hidden />}
        </button>

        <button
          type="button"
          onClick={onBriefing}
          disabled={briefing === "loading"}
          className={`btn h-10 shrink-0 ${briefing === "speaking" ? "btn-accent" : ""}`}
        >
          {briefing === "loading" ? (
            <Loader2 size={16} className="animate-spin" aria-hidden />
          ) : briefing === "speaking" ? (
            <Square size={14} aria-hidden />
          ) : (
            <Sparkles size={16} aria-hidden />
          )}
          {briefing === "speaking" ? "Stop" : "Briefing"}
        </button>
      </form>

      <p aria-live="polite" className="mt-3 flex min-h-5 items-start gap-2 px-1 text-sm text-muted">
        {status ? (
          <>
            {reply && status === reply && <Volume2 size={15} aria-hidden className="mt-0.5 shrink-0 text-accent-text" />}
            <span className={mic.error ? "text-danger" : status === reply ? "text-ink" : ""}>{status}</span>
          </>
        ) : (
          <span>
            Try &ldquo;remind me to call Sam tomorrow at 4pm&rdquo;, &ldquo;add a to-do to send the Q4 report&rdquo;, or ask
            &ldquo;what&apos;s due this week?&rdquo;
          </span>
        )}
      </p>
    </section>
  );
}
