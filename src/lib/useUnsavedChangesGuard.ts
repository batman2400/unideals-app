import { usePreventRemove } from "expo-router";
import { useCallback, useState } from "react";
import { showDialog } from "@/lib/appDialog";

/**
 * Blocks leaving a form when `isDirty` is true, unless `allowLeave()` was
 * called (e.g. after a successful submit).
 *
 * `allowLeave` lowers the block on the next render, so call it before the
 * navigation happens in a later step (a dialog button, for example), not in
 * the same synchronous call as `router.back()`.
 */
export function useUnsavedChangesGuard(isDirty: boolean): () => void {
  const [allowed, setAllowed] = useState(false);

  usePreventRemove(isDirty && !allowed, ({ repeat }) => {
    showDialog(
      "Discard changes?",
      "You have unsaved changes. Leave without saving?",
      [
        { text: "Keep editing", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => {
            setAllowed(true);
            repeat();
          },
        },
      ],
    );
  });

  return useCallback(() => setAllowed(true), []);
}
