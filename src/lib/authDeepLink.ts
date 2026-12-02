/**
 * Handles Supabase auth deep links for password recovery and OAuth.
 *
 * Web relies on `detectSessionInUrl`. Native sets that to false, so we parse
 * the URL ourselves and either exchange a PKCE `code` or call `setSession`
 * with hash tokens.
 */
import * as Linking from "expo-linking";

import {
  isConnectionDroppedError,
  supabase,
  toErrorMessage,
  waitForForegroundConnection,
} from "@/lib/supabase";

export interface AuthDeepLinkResult {
  handled: boolean;
  type: string | null;
  error: string | null;
  isRecovery: boolean;
}

/** PKCE codes can only be exchanged once; Linking + AuthSession both fire. */
let lastConsumedCode: string | null = null;
let lastRecoveryUrl: string | null = null;
const inFlightExchanges = new Map<string, Promise<AuthDeepLinkResult>>();

const ALLOWED_AUTH_PATHS = new Set(["auth/callback", "reset-password"]);
const ALLOWED_DEEP_LINK_SCHEMES = new Set([
  "unideals",
  "exp",
  "exps",
  "http",
  "https",
]);

function extractAuthDeepLinkPath(url: string): string | null {
  const withoutFragment = url.split("#")[0] ?? "";
  const withoutQuery = withoutFragment.split("?")[0] ?? "";
  const schemeMatch = /^([a-z][a-z0-9+.-]*):\/\//i.exec(withoutQuery);
  const rawScheme = schemeMatch?.[1];
  if (!schemeMatch || !rawScheme) return null;

  const scheme = rawScheme.toLowerCase();
  if (!ALLOWED_DEEP_LINK_SCHEMES.has(scheme)) return null;

  const afterScheme = withoutQuery.slice(schemeMatch[0].length);
  if (scheme === "unideals") {
    return afterScheme.replace(/^\/+|\/+$/g, "").toLowerCase();
  }

  // Expo Go / dev client URLs look like `exp://host:port/--/reset-password`.
  const expoMarker = afterScheme.indexOf("/--/");
  if (expoMarker >= 0) {
    return afterScheme
      .slice(expoMarker + 4)
      .replace(/^\/+|\/+$/g, "")
      .toLowerCase();
  }

  // Web/universal links look like `https://host/auth/callback`.
  const slashIndex = afterScheme.indexOf("/");
  if (slashIndex < 0) return "";
  return afterScheme
    .slice(slashIndex + 1)
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase();
}

export function isAllowedAuthDeepLinkUrl(url: string): boolean {
  const routePath = extractAuthDeepLinkPath(url);
  return routePath !== null && ALLOWED_AUTH_PATHS.has(routePath);
}

function safeDeepLinkError(
  errorCode: string | undefined,
  error: string | undefined,
  isRecovery: boolean,
): string {
  const normalized = (errorCode ?? error ?? "").trim().toLowerCase();
  if (normalized === "otp_expired" || normalized === "expired") {
    return isRecovery
      ? "This reset link has expired. Please request a new one."
      : "This sign-in link has expired. Please try again.";
  }
  if (normalized === "access_denied") {
    return isRecovery
      ? "Password reset was cancelled or denied."
      : "Google sign-in was cancelled or denied.";
  }
  if (
    normalized === "server_error" ||
    normalized === "temporarily_unavailable"
  ) {
    return "Authentication is temporarily unavailable. Please try again.";
  }
  return isRecovery
    ? "This reset link is invalid or has expired."
    : "Google sign-in was cancelled or failed.";
}

/** Clears cached deep-link state after password reset completes or sign-out. */
export function clearLastAuthDeepLink(): void {
  lastRecoveryUrl = null;
  lastConsumedCode = null;
  inFlightExchanges.clear();
}

/**
 * The reset link arrives while the app is coming back from Mail. Wait until
 * that resume has dropped the dead socket, and retry once if this resume
 * still cancelled the exchange.
 */
async function whenConnectionReady<T>(run: () => Promise<T>): Promise<T> {
  await waitForForegroundConnection();
  try {
    const result = await run();
    if (!hasConnectionDropped(result)) return result;
  } catch (caught) {
    if (!isConnectionDroppedError(caught)) throw caught;
  }
  await waitForForegroundConnection();
  return run();
}

function hasConnectionDropped(result: unknown): boolean {
  return (
    typeof result === "object" &&
    result !== null &&
    "error" in result &&
    isConnectionDroppedError((result as { error: unknown }).error)
  );
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};

  const pushPair = (raw: string): void => {
    const [rawKey, ...rest] = raw.split("=");
    if (!rawKey) return;
    params[safeDecode(rawKey)] = safeDecode(
      rest.join("=").replace(/\+/g, " "),
    );
  };

  try {
    const parsed = Linking.parse(url);
    if (parsed.queryParams) {
      for (const [key, value] of Object.entries(parsed.queryParams)) {
        if (typeof value === "string") {
          params[key] = value;
        } else if (Array.isArray(value) && typeof value[0] === "string") {
          params[key] = value[0];
        }
      }
    }
  } catch {
    // Fall through to manual parsing.
  }

  const hashIndex = url.indexOf("#");
  if (hashIndex >= 0) {
    url
      .slice(hashIndex + 1)
      .split("&")
      .forEach(pushPair);
  }

  const queryIndex = url.indexOf("?");
  if (queryIndex >= 0) {
    const end = hashIndex >= 0 ? hashIndex : url.length;
    url
      .slice(queryIndex + 1, end)
      .split("&")
      .forEach(pushPair);
  }

  return params;
}

function isRecoveryContext(url: string, type: string | null): boolean {
  if (type === "recovery") return true;
  return /reset-password/i.test(url);
}

export async function handleAuthDeepLink(
  url: string | null | undefined,
): Promise<AuthDeepLinkResult> {
  if (!url || !isAllowedAuthDeepLinkUrl(url)) {
    return { handled: false, type: null, error: null, isRecovery: false };
  }

  const params = parseParams(url);
  const type = params.type ?? null;
  const isRecovery = isRecoveryContext(url, type);
  if (isRecovery) lastRecoveryUrl = url;

  if (params.error || params.error_code) {
    return {
      handled: true,
      type,
      isRecovery,
      error: safeDeepLinkError(params.error_code, params.error, isRecovery),
    };
  }

  try {
    if (params.code) {
      const code = params.code;
      if (lastConsumedCode === code) {
        return { handled: true, type, isRecovery, error: null };
      }

      const inFlight = inFlightExchanges.get(code);
      if (inFlight) {
        return inFlight;
      }

      const exchange = (async (): Promise<AuthDeepLinkResult> => {
        try {
          const { error } = await whenConnectionReady(() =>
            supabase.auth.exchangeCodeForSession(code),
          );
          if (error) {
            return {
              handled: true,
              type,
              isRecovery,
              error: toErrorMessage(
                error,
                "Could not complete sign-in from link.",
              ),
            };
          }

          lastConsumedCode = code;
          return { handled: true, type, isRecovery, error: null };
        } catch (caught) {
          return {
            handled: true,
            type,
            isRecovery,
            error: toErrorMessage(
              caught,
              "Could not process authentication link.",
            ),
          };
        } finally {
          inFlightExchanges.delete(code);
        }
      })();

      inFlightExchanges.set(code, exchange);
      return exchange;
    }
  } catch (caught) {
    return {
      handled: true,
      type,
      isRecovery,
      error: toErrorMessage(caught, "Could not process authentication link."),
    };
  }

  return { handled: false, type, error: null, isRecovery };
}

/** Runs the last reset link again after "Your connection dropped." */
export function retryLastAuthDeepLink(): Promise<AuthDeepLinkResult> {
  return handleAuthDeepLink(lastRecoveryUrl);
}

/** Canonical redirect target for password-reset emails. */
export function getPasswordResetRedirectUrl(): string {
  return Linking.createURL("reset-password");
}

/** Canonical redirect target for Google (and other OAuth) providers. */
export function getOAuthRedirectUrl(): string {
  return Linking.createURL("auth/callback");
}
