"use client";

import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useId, useState, type KeyboardEvent } from "react";
import { useDialog } from "@/hooks/useDialog";
import { hueClass } from "@/lib/hues";
import { TOUR_SCENES, TOUR_SECONDS } from "@/lib/tour";
import { TourScene } from "./TourScenes";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Read `text` aloud while `on`. Stops when `text` changes, `on` turns off, or the tour closes. */
function useNarration(text: string, on: boolean) {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => {
    if (!on || !supported) return;
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || "en-US";
    synth.cancel();
    synth.speak(utterance);
    return () => synth.cancel();
  }, [text, on, supported]);
  return supported;
}

function Player({ onClose, connected }: { onClose: () => void; connected: boolean }) {
  const panel = useDialog(true, onClose);
  const titleId = useId();
  const reduced = prefersReducedMotion();

  const last = TOUR_SCENES.length - 1;
  const [index, setIndex] = useState(0);
  // Without reduced motion it plays by itself. With it, nothing moves and you step through.
  const [playing, setPlaying] = useState(!reduced);
  const [finished, setFinished] = useState(false);
  const [narrate, setNarrate] = useState(false);
  // Bumped to start the current scene over even though the index is the same.
  const [run, setRun] = useState(0);

  const scene = TOUR_SCENES[index];
  const canSpeak = useNarration(scene.narration, narrate && (playing || reduced));

  const go = useCallback(
    (to: number) => {
      setIndex(Math.min(Math.max(to, 0), last));
      setFinished(false);
      setRun((n) => n + 1);
      // A scene that starts paused would sit on its empty first frame, so moving always plays.
      if (!reduced) setPlaying(true);
    },
    [last, reduced],
  );

  const onSceneEnd = () => {
    if (index < last) {
      setIndex(index + 1);
      setRun((n) => n + 1);
    } else {
      setPlaying(false);
      setFinished(true);
    }
  };

  const toggle = () => {
    if (finished) {
      go(0);
      return;
    }
    setPlaying((p) => !p);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(index + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(index - 1);
    }
  };

  const stageLook = scene.id === "calendar" ? "cal cal-lav" : `card-wash ${hueClass(scene.hue)}`;

  return (
    <div className="fixed inset-0 z-50 flex overflow-y-auto p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="fixed inset-0 bg-[#0b1620]/60" aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="card relative m-auto w-full max-w-2xl p-4 outline-none sm:p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">{TOUR_SECONDS < 70 ? "1-minute tour" : "Quick tour"}</p>
            <h2 id={titleId} className="text-xl font-bold">
              Welcome to Signal Inbox
            </h2>
          </div>
          <button type="button" className="btn btn-quiet btn-icon" onClick={onClose} aria-label="Close the tour">
            <X size={18} aria-hidden />
          </button>
        </div>

        <ol className="mt-3 flex gap-1.5" aria-label="Tour progress">
          {TOUR_SCENES.map((s, i) => (
            <li key={s.id} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Step ${i + 1} of ${TOUR_SCENES.length}: ${s.label}`}
                aria-current={i === index ? "step" : undefined}
                title={s.label}
                className="group block h-5 w-full cursor-pointer rounded-full"
              >
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-inset" style={{ boxShadow: "var(--shadow-pressed)" }}>
                  <span
                    key={i === index ? `now-${run}` : i < index ? "done" : "todo"}
                    className={`block h-full rounded-full bg-accent-strong ${i === index ? "tour-fill" : ""}`}
                    style={{
                      transform: i < index ? "scaleX(1)" : i === index ? undefined : "scaleX(0)",
                      transformOrigin: "left",
                      animationDuration: i === index ? `${s.seconds}s` : undefined,
                      animationPlayState: playing ? "running" : "paused",
                    }}
                    onAnimationEnd={i === index ? onSceneEnd : undefined}
                  />
                </span>
              </button>
            </li>
          ))}
        </ol>

        <div className={`relative mt-3 h-[22rem] overflow-hidden rounded-3xl border border-line ${stageLook} ${playing ? "" : "tour-paused"}`}>
          <span className="chip absolute top-3 right-3 z-10 text-[11px]">Example, not your data</span>
          {/* The picture is decoration; the caption below says the same thing in words. */}
          <div className="h-full" aria-hidden>
            <TourScene key={`${scene.id}-${run}`} id={scene.id} />
          </div>
        </div>

        <div className="mt-3 min-h-[5.5rem]" aria-live="polite">
          <p className="text-xs font-semibold text-muted">
            Step {index + 1} of {TOUR_SCENES.length}
          </p>
          <h3 className="text-lg leading-tight font-bold">{scene.title}</h3>
          <p className="mt-1 text-sm leading-relaxed">{scene.caption}</p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-icon" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous step">
            <ChevronLeft size={17} aria-hidden />
          </button>
          {!reduced && (
            <button type="button" className="btn" onClick={toggle} aria-label={finished ? "Watch again" : playing ? "Pause" : "Play"}>
              {finished ? <RotateCcw size={15} aria-hidden /> : playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
              {finished ? "Replay" : playing ? "Pause" : "Play"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => go(index + 1)}
            disabled={index === last}
            aria-label="Next step"
          >
            <ChevronRight size={17} aria-hidden />
          </button>
          {canSpeak && (
            <button
              type="button"
              className={`btn btn-icon ${narrate ? "btn-accent" : ""}`}
              aria-pressed={narrate}
              aria-label={narrate ? "Turn narration off" : "Read the tour aloud"}
              title={narrate ? "Narration on" : "Read the tour aloud"}
              onClick={() => setNarrate((v) => !v)}
            >
              {narrate ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
            </button>
          )}

          <div className="ml-auto flex items-center gap-2">
            {index === last ? (
              connected ? (
                <button type="button" className="btn btn-accent" onClick={onClose}>
                  Start using Signal Inbox
                </button>
              ) : (
                <>
                  <button type="button" className="btn" onClick={onClose}>
                    Not now
                  </button>
                  <a href="/api/auth/google" className="btn btn-accent">
                    Connect Gmail &amp; Calendar
                  </a>
                </>
              )
            ) : (
              <button type="button" className="btn btn-quiet" onClick={onClose}>
                Skip tour
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The welcome tour: a short animated walkthrough in a dialog, like the intro video in other apps but
 * drawn in the page, so it matches the theme, needs no download and shows nothing of the user's mail.
 * It plays by itself, can be paused, stepped or skipped, and reads aloud only if asked. The player
 * mounts when the tour opens, so every viewing starts fresh at step one.
 */
export function WelcomeTour({ open, onClose, connected }: { open: boolean; onClose: () => void; connected: boolean }) {
  return open ? <Player onClose={onClose} connected={connected} /> : null;
}
