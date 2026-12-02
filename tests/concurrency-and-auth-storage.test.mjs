import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { inspectAppUpdate } from "@/lib/appUpdate";
import {
  clearLastAuthDeepLink,
  getOAuthRedirectUrl,
  getPasswordResetRedirectUrl,
  handleAuthDeepLink,
  isAllowedAuthDeepLinkUrl,
  retryLastAuthDeepLink,
} from "@/lib/authDeepLink";
import { withKeychainLock } from "@/lib/keychainLock";
import { polyfillWebCrypto } from "@/lib/polyfillWebCrypto";
import { getAuthStorage } from "@/lib/secureAuthStorage";
import { assertValidUploadUserId } from "@/lib/uploadLocalFile";
import { sanitizePostgrestSearch } from "@/lib/useAdmin";
import { withTimeout } from "@/lib/withTimeout";
import {
  asyncStorageMap,
  resetAsyncStorageMock,
} from "./mocks/async-storage.mjs";
import {
  constantsMockState,
  resetConstantsMock,
} from "./mocks/expo-constants.mjs";
import {
  expoCryptoMockState,
  resetExpoCryptoMock,
} from "./mocks/expo-crypto.mjs";
import {
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  resetSecureStoreMock,
  secureStoreMap,
  secureStoreMockState,
} from "./mocks/expo-secure-store.mjs";
import { resetRnMock, rnMockState } from "./mocks/react-native.mjs";
import { resetSupabaseMock, supabaseMockState } from "./mocks/supabase.mjs";

describe("withTimeout and withKeychainLock", () => {
  it("resolves fast promises and rejects expired ones with custom message", async () => {
    const ok = await withTimeout(Promise.resolve("done"), 100, "timed out");
    assert.equal(ok, "done");

    await assert.rejects(
      () => withTimeout(new Promise(() => undefined), 15, "Custom timeout"),
      /Custom timeout/,
    );
  });

  it("serializes keychain tasks sequentially even when one fails", async () => {
    const events = [];
    let active = 0;
    let maxConcurrent = 0;

    const runTask = (id, shouldFail = false) =>
      withKeychainLock(async () => {
        active += 1;
        maxConcurrent = Math.max(maxConcurrent, active);
        events.push(`start:${id}`);
        await new Promise((r) => setTimeout(r, 10));
        events.push(`end:${id}`);
        active -= 1;
        if (shouldFail) throw new Error(`fail:${id}`);
        return id;
      });

    const p1 = runTask(1);
    const p2 = runTask(2, true);
    const p3 = runTask(3);

    assert.equal(await p1, 1);
    await assert.rejects(() => p2, /fail:2/);
    assert.equal(await p3, 3);
    assert.equal(maxConcurrent, 1);
    assert.deepEqual(events, [
      "start:1",
      "end:1",
      "start:2",
      "end:2",
      "start:3",
      "end:3",
    ]);
  });
});

describe("secureAuthStorage chunking and legacy migration", () => {
  beforeEach(() => {
    resetRnMock();
    resetSecureStoreMock();
    resetAsyncStorageMock();
    rnMockState.os = "ios";
  });

  it("chunks >1800-char payloads, cleans stale chunks on shrink, and removes all keys", async () => {
    const storage = getAuthStorage();
    const bigSession = "A".repeat(4000);
    await storage.setItem("sb-session-chunked", bigSession);

    assert.equal(secureStoreMap.get("sb-session-chunked.n"), "3");
    assert.equal(secureStoreMap.get("sb-session-chunked.0")?.length, 1800);
    assert.equal(secureStoreMap.get("sb-session-chunked.2")?.length, 400);
    assert.deepEqual(secureStoreMockState.lastOptions, {
      keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });

    // Shrink payload -> `.2` should be deleted
    await storage.setItem("sb-session-chunked", "small");
    assert.equal(secureStoreMap.get("sb-session-chunked.n"), "1");
    assert.equal(secureStoreMap.has("sb-session-chunked.2"), false);

    // Memory cache hit: even if SecureStore fails, getItem serves memoryStore
    secureStoreMockState.failGet = true;
    assert.equal(await storage.getItem("sb-session-chunked"), "small");

    await storage.removeItem("sb-session-chunked");
    assert.equal(secureStoreMap.has("sb-session-chunked.n"), false);
    assert.equal(secureStoreMap.has("sb-session-chunked.0"), false);
  });

  it("fails closed on missing chunks and never falls back to plaintext AsyncStorage on write error", async () => {
    const storage = getAuthStorage();
    secureStoreMockState.failSet = true;
    await storage.setItem("sb-no-plaintext", "secret-session-jwt");
    assert.equal(asyncStorageMap.has("sb-no-plaintext"), false);

    // Missing part key returns null rather than concatenating partial session
    secureStoreMockState.failSet = false;
    secureStoreMap.set("sb-corrupt-chunk.n", "2");
    secureStoreMap.set("sb-corrupt-chunk.0", "part0");
    assert.equal(await storage.getItem("sb-corrupt-chunk"), null);
  });

  it("migrates legacy AsyncStorage sessions into SecureStore on first read", async () => {
    const storage = getAuthStorage();
    asyncStorageMap.set("sb-legacy-key", "legacy-jwt-payload");

    const value = await storage.getItem("sb-legacy-key");
    assert.equal(value, "legacy-jwt-payload");
    assert.equal(asyncStorageMap.has("sb-legacy-key"), false);
    assert.equal(secureStoreMap.get("sb-legacy-key.n"), "1");
    assert.equal(secureStoreMap.get("sb-legacy-key.0"), "legacy-jwt-payload");
  });
});

describe("authDeepLink", () => {
  beforeEach(() => {
    resetSupabaseMock();
  });

  it("builds canonical redirect URLs", () => {
    assert.equal(getPasswordResetRedirectUrl(), "unideals://reset-password");
    assert.equal(getOAuthRedirectUrl(), "unideals://auth/callback");
  });

  it("handles PKCE code exchange, deduplicates repeat delivery while keeping recovery flags, and retries", async () => {
    const resetUrl =
      "unideals://reset-password?code=pkce-code-1&type=recovery";
    const first = await handleAuthDeepLink(resetUrl);
    assert.deepEqual(first, {
      handled: true,
      type: "recovery",
      isRecovery: true,
      error: null,
    });
    assert.deepEqual(supabaseMockState.exchangeCalls, ["pkce-code-1"]);

    // Second delivery of the same code must not re-exchange and must keep recovery metadata
    const second = await handleAuthDeepLink(resetUrl);
    assert.deepEqual(second, {
      handled: true,
      type: "recovery",
      isRecovery: true,
      error: null,
    });
    assert.deepEqual(supabaseMockState.exchangeCalls, ["pkce-code-1"]);

    // Retry uses lastRecoveryUrl cleanly
    const retried = await retryLastAuthDeepLink();
    assert.equal(retried.isRecovery, true);
  });

  it("restricts deep-link paths, rejects implicit hash tokens and session fallback, and sanitizes errors", async () => {
    clearLastAuthDeepLink();

    assert.equal(isAllowedAuthDeepLinkUrl("unideals://reset-password?code=1"), true);
    assert.equal(isAllowedAuthDeepLinkUrl("unideals://auth/callback?code=1"), true);
    assert.equal(isAllowedAuthDeepLinkUrl("exp://127.0.0.1:8081/--/reset-password?code=1"), true);
    assert.equal(isAllowedAuthDeepLinkUrl("unideals://deal/42?error=access_denied"), false);
    assert.equal(isAllowedAuthDeepLinkUrl("javascript://auth/callback?code=1"), false);

    const disallowed = await handleAuthDeepLink(
      "unideals://deal/42?error_description=spoofed",
    );
    assert.equal(disallowed.handled, false);

    // Hash access_token/refresh_token must not call setSession
    const implicitHash = await handleAuthDeepLink(
      "unideals://auth/callback?note=%E0%A4%A#access_token=at1&refresh_token=rt1",
    );
    assert.equal(implicitHash.handled, false);
    assert.deepEqual(supabaseMockState.setSessionCalls, []);

    // OAuth / recovery error descriptions map to allowlisted messages (never reflect attacker string)
    const oauthErr = await handleAuthDeepLink(
      "unideals://auth/callback?error=access_denied&error_description=Attacker+phishing+text",
    );
    assert.equal(oauthErr.handled, true);
    assert.equal(oauthErr.error, "Google sign-in was cancelled or denied.");

    // Failed PKCE exchange must NOT fall back to existing.session
    supabaseMockState.getSessionImpl = async () => ({
      data: { session: { access_token: "existing" } },
    });
    supabaseMockState.exchangeCodeImpl = async () => ({
      error: { message: "Invalid code verifier" },
    });
    const failedExchange = await handleAuthDeepLink(
      "unideals://reset-password?code=bad-code&type=recovery",
    );
    assert.equal(failedExchange.handled, true);
    assert.equal(failedExchange.error, "Invalid code verifier");

    // clearLastAuthDeepLink clears cached recovery retry URL
    const retriedBeforeClear = await retryLastAuthDeepLink();
    assert.equal(retriedBeforeClear.handled, true);
    clearLastAuthDeepLink();
    const retriedAfterClear = await retryLastAuthDeepLink();
    assert.equal(retriedAfterClear.handled, false);
  });
});

describe("security utilities: polyfillWebCrypto, PostgREST search, upload UUIDs", () => {
  beforeEach(() => {
    resetExpoCryptoMock();
  });

  it("fills missing crypto.getRandomValues via expo-crypto without clobbering existing properties", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
    const customMarker = () => "kept-marker";
    try {
      Object.defineProperty(globalThis, "crypto", {
        configurable: true,
        writable: true,
        value: { customHelper: customMarker },
      });
      polyfillWebCrypto();
      const out = new Uint8Array(12);
      globalThis.crypto.getRandomValues(out);
      assert.deepEqual(expoCryptoMockState.calls, [12]);
      assert.equal(typeof globalThis.crypto.subtle?.digest, "function");
      assert.equal(globalThis.crypto.customHelper, customMarker);
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, "crypto", descriptor);
      }
    }
  });

  it("strips PostgREST filter delimiters from admin search strings and validates upload UUIDs", () => {
    assert.equal(
      sanitizePostgrestSearch("  pizza%,id.eq.1,(hack)'\"\\  "),
      "pizza id eq 1 hack",
    );
    assert.equal(
      assertValidUploadUserId("123e4567-e89b-12d3-a456-426614174000"),
      "123e4567-e89b-12d3-a456-426614174000",
    );
    assert.throws(
      () => assertValidUploadUserId("../other-user"),
      /signed in/i,
    );
  });
});

describe("appUpdate", () => {
  beforeEach(() => {
    resetRnMock();
    resetConstantsMock();
    resetSupabaseMock();
    globalThis.__DEV__ = false;
  });

  it("compares semver strings accurately and respects __DEV__ and fallback", async () => {
    constantsMockState.nativeAppVersion = "0.1.9";
    rnMockState.os = "android";
    supabaseMockState.minStoreVersionResult = {
      data: { min_store_version: "0.1.10" },
      error: null,
    };
    const androidUpdate = await inspectAppUpdate();
    assert.equal(androidUpdate.kind, "store");
    assert.match(androidUpdate.url ?? "", /play\.google\.com/);

    rnMockState.os = "ios";
    constantsMockState.nativeAppVersion = "1.2.0";
    supabaseMockState.minStoreVersionResult = {
      data: { min_store_version: "1.2.0" },
      error: null,
    };
    assert.deepEqual(await inspectAppUpdate(), { kind: "none" });

    supabaseMockState.minStoreVersionResult = {
      data: { min_store_version: "2.0.0" },
      error: null,
    };
    const iosUpdate = await inspectAppUpdate();
    assert.equal(iosUpdate.kind, "store");
    assert.match(iosUpdate.url ?? "", /apps\.apple\.com/);

    // __DEV__ bypasses store check
    globalThis.__DEV__ = true;
    assert.deepEqual(await inspectAppUpdate(), { kind: "none" });
    globalThis.__DEV__ = false;

    // Network/Supabase error safely falls back to none
    supabaseMockState.minStoreVersionResult = () => {
      throw new Error("network down");
    };
    assert.deepEqual(await inspectAppUpdate(), { kind: "none" });
  });
});
