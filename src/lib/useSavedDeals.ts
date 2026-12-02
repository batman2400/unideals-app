/**
 * Shared saved-deal IDs for the signed-in user across all mounted tabs/screens.
 * Port of the web app's `useSavedDealIds` in `src/lib/useDeals.js`.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { showDialog } from "@/lib/appDialog";

import { useAuth } from "@/context/AuthContext";
import { supabase, toErrorMessage } from "@/lib/supabase";
import { REQUEST_TIMEOUT_MS, withTimeout } from "@/lib/withTimeout";

const DUPLICATE_SAVE_CODE = "23505";
const EMPTY_SAVED_IDS = new Set<number>();

export interface UseSavedDealsResult {
  savedIds: Set<number>;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  toggleSave: (dealId: number) => Promise<void>;
}

type SavedDealsSnapshot = {
  userId: string | null;
  savedIds: Set<number>;
  isLoading: boolean;
  error: string | null;
};

let snapshot: SavedDealsSnapshot = {
  userId: null,
  savedIds: EMPTY_SAVED_IDS,
  isLoading: true,
  error: null,
};

let loadedUserId: string | null = null;
let loadGeneration = 0;
let inFlightPromise: { userId: string; promise: Promise<void> } | null = null;
const pendingIds = new Set<number>();
const subscribers = new Set<() => void>();

function emitSnapshot(next: SavedDealsSnapshot): void {
  snapshot = next;
  for (const listener of subscribers) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

function getSnapshot(): SavedDealsSnapshot {
  return snapshot;
}

async function fetchSavedDealsForUser(userId: string): Promise<void> {
  if (inFlightPromise && inFlightPromise.userId === userId) {
    return inFlightPromise.promise;
  }

  const generation = ++loadGeneration;
  if (loadedUserId !== userId) {
    emitSnapshot({
      userId,
      savedIds: EMPTY_SAVED_IDS,
      isLoading: true,
      error: null,
    });
  }

  const run = (async () => {
    try {
      const { data, error: queryError } = await withTimeout(
        supabase
          .from("saved_deals")
          .select("deal_id")
          .eq("user_id", userId),
        REQUEST_TIMEOUT_MS,
        "Could not load saved deals.",
      );

      if (generation !== loadGeneration || snapshot.userId !== userId) return;

      if (queryError) {
        emitSnapshot({
          ...snapshot,
          error: toErrorMessage(queryError, "Could not load saved deals."),
          savedIds: loadedUserId === userId ? snapshot.savedIds : EMPTY_SAVED_IDS,
          isLoading: false,
        });
      } else {
        loadedUserId = userId;
        emitSnapshot({
          userId,
          error: null,
          savedIds: new Set((data ?? []).map((row) => Number(row.deal_id))),
          isLoading: false,
        });
      }
    } catch (caught) {
      if (generation !== loadGeneration || snapshot.userId !== userId) return;
      emitSnapshot({
        ...snapshot,
        error: toErrorMessage(caught, "Could not load saved deals."),
        savedIds: loadedUserId === userId ? snapshot.savedIds : EMPTY_SAVED_IDS,
        isLoading: false,
      });
    } finally {
      if (inFlightPromise?.userId === userId) {
        inFlightPromise = null;
      }
    }
  })();

  inFlightPromise = { userId, promise: run };
  return run;
}

export function useSavedDeals(): UseSavedDealsResult {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!userId) {
      loadGeneration += 1;
      loadedUserId = null;
      inFlightPromise = null;
      pendingIds.clear();
      if (
        snapshot.userId !== null ||
        snapshot.isLoading ||
        snapshot.savedIds.size > 0 ||
        snapshot.error !== null
      ) {
        emitSnapshot({
          userId: null,
          savedIds: EMPTY_SAVED_IDS,
          isLoading: false,
          error: null,
        });
      }
      return;
    }

    if (snapshot.userId !== userId) {
      pendingIds.clear();
      void fetchSavedDealsForUser(userId);
    }
  }, [userId]);

  const refresh = useCallback(async (): Promise<void> => {
    if (!userId) {
      emitSnapshot({
        userId: null,
        savedIds: EMPTY_SAVED_IDS,
        isLoading: false,
        error: null,
      });
      return;
    }
    inFlightPromise = null;
    await fetchSavedDealsForUser(userId);
  }, [userId]);

  const toggleSave = useCallback(
    async (dealId: number): Promise<void> => {
      if (!userId) {
        showDialog("Sign in required", "Sign in to save deals.");
        return;
      }
      if (pendingIds.has(dealId)) return;

      const wasSaved = snapshot.savedIds.has(dealId);
      pendingIds.add(dealId);

      const optimistic = new Set(snapshot.savedIds);
      if (wasSaved) {
        optimistic.delete(dealId);
      } else {
        optimistic.add(dealId);
      }
      emitSnapshot({
        ...snapshot,
        savedIds: optimistic,
      });

      try {
        if (wasSaved) {
          const { error: deleteError } = await supabase
            .from("saved_deals")
            .delete()
            .eq("user_id", userId)
            .eq("deal_id", dealId);
          if (deleteError) throw deleteError;
        } else {
          const { error: insertError } = await supabase.from("saved_deals").insert({
            user_id: userId,
            deal_id: dealId,
          });
          if (insertError && insertError.code !== DUPLICATE_SAVE_CODE) {
            throw insertError;
          }
        }
      } catch (caught) {
        if (snapshot.userId === userId) {
          const rolledBack = new Set(snapshot.savedIds);
          if (wasSaved) {
            rolledBack.add(dealId);
          } else {
            rolledBack.delete(dealId);
          }
          emitSnapshot({
            ...snapshot,
            savedIds: rolledBack,
          });
          showDialog(
            "Could not update saved deals",
            toErrorMessage(caught, "Please try again."),
          );
        }
      } finally {
        pendingIds.delete(dealId);
      }
    },
    [userId],
  );

  return {
    savedIds: state.userId === userId ? state.savedIds : EMPTY_SAVED_IDS,
    isLoading: userId ? state.userId !== userId || state.isLoading : false,
    error: state.userId === userId ? state.error : null,
    refresh,
    toggleSave,
  };
}
