"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Text-to-speech through the browser's window.speechSynthesis (no external API).
 *
 * Browsers refuse to speak before the user has interacted with the page, which
 * is exactly the situation for a briefing on dashboard open. When that happens
 * the text is held and spoken on the first click or key press, and
 * `needsGesture` lets the UI say so.
 */
export function useSpeech() {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [needsGesture, setNeedsGesture] = useState(false);
  const pendingText = useRef<string | null>(null);
  const disarm = useRef<(() => void) | null>(null);

  useEffect(() => setSupported("speechSynthesis" in window), []);

  const speakNow = useCallback((text: string) => {
    const synth = window.speechSynthesis;
    synth.cancel();

    // Chrome cuts long utterances off after ~15s, so speak sentence by sentence.
    const sentences = text.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
    let remaining = sentences.length;
    let blocked = false;
    setSpeaking(true);

    const finish = () => {
      remaining -= 1;
      if (remaining <= 0) setSpeaking(false);
    };

    for (const sentence of sentences) {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.lang = navigator.language || "en-US";
      utterance.onend = finish;
      utterance.onerror = (event) => {
        if (event.error === "canceled" || event.error === "interrupted") return; // replaced or stopped on purpose
        if (event.error === "not-allowed") {
          if (blocked) return;
          blocked = true;
          pendingText.current = text;
          setSpeaking(false);
          setNeedsGesture(true);
          arm();
          return;
        }
        finish();
      };
      synth.speak(utterance);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Speak the held text as soon as the user does something on the page. */
  const arm = useCallback(() => {
    disarm.current?.();
    const handler = () => {
      disarm.current?.();
      const text = pendingText.current;
      pendingText.current = null;
      setNeedsGesture(false);
      if (text) speakNow(text);
    };
    window.addEventListener("pointerdown", handler, true);
    window.addEventListener("keydown", handler, true);
    disarm.current = () => {
      window.removeEventListener("pointerdown", handler, true);
      window.removeEventListener("keydown", handler, true);
      disarm.current = null;
    };
  }, [speakNow]);

  const speak = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window) || !text.trim()) return;
      disarm.current?.();
      pendingText.current = null;
      setNeedsGesture(false);

      // No interaction yet: do not even try, queue it for the first gesture.
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
        pendingText.current = text;
        setNeedsGesture(true);
        arm();
        return;
      }
      speakNow(text);
    },
    [arm, speakNow],
  );

  const stop = useCallback(() => {
    disarm.current?.();
    pendingText.current = null;
    setNeedsGesture(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  useEffect(
    () => () => {
      disarm.current?.();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [],
  );

  return { supported, speaking, needsGesture, speak, stop };
}
