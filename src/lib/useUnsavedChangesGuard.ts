import { usePreventRemove } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";

/**
 * Blocks leaving a form when `isDirty` is true, unless `allowLeave()` was
 * called (e.g. after a successful submit).
 */
export function useUnsavedChangesGuard(isDirty: boolean): () => void {
  const [suppressed, setSuppressed] = useState(false);

  useEffect(() => {
    if (!isDirty && suppressed) {
      setSuppressed(false);
    }
  }, [isDirty, suppressed]);

  const disablePrevention = usePreventRemove(
    isDirty && !suppressed,
    ({ repeat }) => {
      Alert.alert(
        "Discard changes?",
        "You have unsaved changes. Leave without saving?",
        [
          { text: "Keep editing", style: "cancel" },
          {
            text: "Discard",
            style: "destructive",
            onPress: () => {
              setSuppressed(true);
              repeat();
            },
          },
        ],
      );
    },
  );

  return useCallback(() => {
    setSuppressed(true);
    disablePrevention();
  }, [disablePrevention]);
}
