import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { inspectAppUpdate } from "@/lib/appUpdate";
import {
  getOAuthRedirectUrl,
  getPasswordResetRedirectUrl,
  handleAuthDeepLink,
  retryLastAuthDeepLink,
} from "@/lib/authDeepLink";
import { withKeychainLock } from "@/lib/keychainLock";
import { getAuthStorage } from "@/lib/secureAuthStorage";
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

  it("handles malformed percent-encoding without throwing URIError, hash tokens, and OAuth errors", async () => {
    const malformed = await handleAuthDeepLink(
      "unideals://auth/callback?note=%E0%A4%A#access_token=at1&refresh_token=rt1",
    );
    assert.equal(malformed.handled, true);
    assert.equal(malformed.error, null);
    assert.deepEqual(supabaseMockState.setSessionCalls, [
      { access_token: "at1", refresh_token: "rt1" },
    ]);

    const oauthErr = await handleAuthDeepLink(
      "unideals://auth/callback?error=access_denied&error_description=User+cancelled",
    );
    assert.equal(oauthErr.handled, true);
    assert.equal(oauthErr.error, "User cancelled");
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
