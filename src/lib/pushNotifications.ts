/**
 * Expo push tokens for student deal/event alerts.
 *
 * Tokens live in `public.push_tokens` (see supabase_push_notifications.sql).
 * Sending is a Supabase Edge Function, not this module.
 *
 * Native modules (`expo-notifications`, `expo-device`) are loaded lazily so
 * Expo Go and older development APKs can still boot. Push is a no-op there.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import { withKeychainLock } from "@/lib/keychainLock";
import { supabase } from "@/lib/supabase";
import { withTimeout } from "@/lib/withTimeout";

const TOKEN_CACHE_KEY = "unideals.push-token";
const PUSH_TOKEN_TIMEOUT_MS = 8000;
export const PUSH_CHANNEL_ID = "deals-events";

export type PushTarget =
  | { type: "deal" | "event"; id: string }
  | { type: "verification" | "brand_application" };

type NotificationsModule = typeof import("expo-notifications");

interface NotificationResponseLike {
  notification: {
    request: {
      content: {
        data?: unknown;
      };
    };
  };
}

let didConsumeInitialResponse = false;
let initialConsumePromise: Promise<PushTarget | null | undefined> | null = null;
let notificationsModule: NotificationsModule | null | undefined;
let notificationsReady: Promise<NotificationsModule | null> | null = null;

interface ServerRegistrationNative {
  getRegistrationInfoAsync?: () => Promise<string | null>;
}

function easProjectId(): string | null {
  const fromEas = Constants.easConfig?.projectId;
  if (typeof fromEas === "string" && fromEas.length > 0) return fromEas;
  const fromExtra = Constants.expoConfig?.extra?.eas?.projectId;
  if (typeof fromExtra === "string" && fromExtra.length > 0) return fromExtra;
  return null;
}

function canUsePush(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}

function nativePushAvailable(): boolean {
  return requireOptionalNativeModule("ExpoPushTokenManager") != null;
}

function getNotifications(): NotificationsModule | null {
  if (notificationsModule !== undefined) return notificationsModule;
  if (!canUsePush() || !nativePushAvailable()) {
    notificationsModule = null;
    return null;
  }

  try {
    const Notifications = require("expo-notifications") as NotificationsModule;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    notificationsModule = Notifications;
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught);
    console.warn("[push] Native notifications unavailable:", message);
    notificationsModule = null;
  }

  return notificationsModule;
}

/**
 * First import of expo-notifications reads the Keychain immediately, and
 * getExpoPushTokenAsync reads it again. Both have to wait for any session
 * read to finish, then this drains that import-time read before returning.
 */
function ensureNotificationsReady(): Promise<NotificationsModule | null> {
  if (notificationsReady) return notificationsReady;

  notificationsReady = withKeychainLock(async () => {
    const notifications = getNotifications();
    if (!notifications) return null;
    await drainServerRegistration();
    return notifications;
  }).catch((error: unknown) => {
    notificationsReady = null;
    throw error;
  });

  return notificationsReady;
}

async function drainServerRegistration(): Promise<void> {
  const native = requireOptionalNativeModule<ServerRegistrationNative>(
    "NotificationsServerRegistrationModule",
  );
  if (!native?.getRegistrationInfoAsync) return;

  try {
    await native.getRegistrationInfoAsync();
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught);
    console.warn("[push] Keychain registration read skipped:", message);
  }
}

async function readCachedToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_CACHE_KEY);
  } catch {
    return null;
  }
}

async function writeCachedToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(TOKEN_CACHE_KEY, token);
  } catch {
    // Cache is an optimization.
  }
}

async function clearCachedToken(): Promise<void> {
  try {
    await AsyncStorage.removeItem(TOKEN_CACHE_KEY);
  } catch {
    // Ignore.
  }
}

async function ensureAndroidChannel(
  Notifications: NotificationsModule,
): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
    name: "Deals and events",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function permissionsGranted(
  Notifications: NotificationsModule,
): Promise<boolean> {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  if (existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return (
    requested.granted ||
    requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

/**
 * Ask for permission (students only) and upsert this device token.
 * No-ops on web, simulators, older APKs, and when permission is denied.
 */
export async function registerStudentPushToken(): Promise<void> {
  try {
    const Notifications = await ensureNotificationsReady();
    if (!Notifications) return;

    const allowed = await permissionsGranted(Notifications);
    if (!allowed) return;

    await ensureAndroidChannel(Notifications);

    const projectId = easProjectId();
    const tokenResponse = await withKeychainLock(() =>
      withTimeout(
        Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined,
        ),
        PUSH_TOKEN_TIMEOUT_MS,
        "Push token request timed out.",
      ),
    );
    const token = tokenResponse.data;
    if (!token) return;

    const platform = Platform.OS === "ios" ? "ios" : "android";
    const { error } = await supabase.rpc("upsert_own_push_token", {
      p_token: token,
      p_platform: platform,
    });
    if (error) {
      console.warn("[push] Could not save push token:", error.message);
      return;
    }
    await writeCachedToken(token);
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught);
    console.warn("[push] Token registration skipped:", message);
  }
}

/**
 * Remove this device token so a signed-out or non-student account stops
 * receiving student alerts. Must run while a session is still valid.
 */
export async function unregisterDevicePushToken(): Promise<void> {
  if (!canUsePush()) return;

  const token = await readCachedToken();
  if (!token) return;

  try {
    const { error } = await supabase.rpc("unregister_push_token", {
      p_token: token,
    });
    if (error) {
      console.warn("[push] Could not remove push token:", error.message);
      return;
    }
    await clearCachedToken();
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : String(caught);
    console.warn("[push] Token unregister skipped:", message);
  }
}

export function targetFromPushData(
  data: Record<string, unknown> | null | undefined,
): PushTarget | null {
  if (!data) return null;
  const type = data.type;
  const rawId = data.id;
  const id =
    typeof rawId === "number"
      ? String(rawId)
      : typeof rawId === "string"
        ? rawId
        : "";
  if (type === "verification" || type === "brand_application") {
    return { type };
  }
  if (!id) return null;
  if (type === "deal" || type === "event") {
    return { type, id };
  }
  return null;
}

function targetFromResponse(
  response: NotificationResponseLike | null,
): PushTarget | null {
  if (!response) return null;
  const data = response.notification.request.content.data;
  if (!data || typeof data !== "object") return null;
  return targetFromPushData(data as Record<string, unknown>);
}

/**
 * Cold-start tap. Reads the launch notification without clearing it.
 * `undefined` means the notifications module is not ready yet, so the caller
 * should retry. `null` means there was no launch tap. A target stays available
 * until `finishInitialPushConsume`, so a cancelled caller does not drop it.
 */
export async function consumeInitialPushTarget(): Promise<
  PushTarget | null | undefined
> {
  if (didConsumeInitialResponse || !canUsePush()) return null;
  if (initialConsumePromise) return initialConsumePromise;

  initialConsumePromise = (async () => {
    try {
      const Notifications = await ensureNotificationsReady();
      if (!Notifications) return undefined;
      return targetFromResponse(Notifications.getLastNotificationResponse());
    } catch {
      return undefined;
    } finally {
      initialConsumePromise = null;
    }
  })();

  return initialConsumePromise;
}

/** Drop the launch notification after it was opened or confirmed empty. */
export function finishInitialPushConsume(): void {
  if (didConsumeInitialResponse) return;
  didConsumeInitialResponse = true;
  void ensureNotificationsReady()
    .then((Notifications) => {
      Notifications?.clearLastNotificationResponse();
    })
    .catch(() => {});
}

export function subscribeToPushResponses(
  onTarget: (target: PushTarget) => void,
): () => void {
  let subscription: { remove(): void } | null = null;
  let cancelled = false;

  void ensureNotificationsReady()
    .then((Notifications) => {
      if (cancelled || !Notifications) return;
      subscription = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          const target = targetFromResponse(response);
          if (target) onTarget(target);
        },
      );
    })
    .catch((caught: unknown) => {
      const message = caught instanceof Error ? caught.message : String(caught);
      console.warn("[push] Response listener skipped:", message);
    });

  return () => {
    cancelled = true;
    subscription?.remove();
  };
}

export function subscribeToPushTokenRefresh(): () => void {
  let subscription: { remove(): void } | null = null;
  let cancelled = false;

  void ensureNotificationsReady()
    .then((Notifications) => {
      if (cancelled || !Notifications) return;
      subscription = Notifications.addPushTokenListener(() => {
        void registerStudentPushToken();
      });
    })
    .catch((caught: unknown) => {
      const message = caught instanceof Error ? caught.message : String(caught);
      console.warn("[push] Token refresh listener skipped:", message);
    });

  return () => {
    cancelled = true;
    subscription?.remove();
  };
}
