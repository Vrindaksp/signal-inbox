"use client";

import { useCallback, type RefObject } from "react";
import { spliceAtSelection } from "@/lib/emoji";

/**
 * Insert text at the cursor of a controlled input or textarea. Browsers remember a field's selection
 * after it loses focus, so this still works when the click that triggered it was on a picker.
 * Returns true if the text went in, false if there was no room under `maxLength`.
 */
export function useTextInsert(
  ref: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  value: string,
  setValue: (next: string) => void,
  maxLength?: number,
) {
  return useCallback(
    (text: string): boolean => {
      const el = ref.current;
      const result = spliceAtSelection(value, el?.selectionStart ?? null, el?.selectionEnd ?? null, text, maxLength);
      if (!result) return false;
      setValue(result.value);
      // After React has put the new value in, move the cursor to just after what was inserted.
      requestAnimationFrame(() => el?.setSelectionRange(result.caret, result.caret));
      return true;
    },
    [ref, value, setValue, maxLength],
  );
}
