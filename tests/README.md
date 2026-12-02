# tests

Zero-dependency Node 24 unit test suite, ESM path/mock loader, and native module stubs verifying pure logic, mappers, storage chunking, deep-link parsing, and update checks.

## Contents

| File / dir | Purpose |
| --- | --- |
| `register-loader.mjs` | Entry hook registered via `--import`; defaults `globalThis.__DEV__ = false` and registers `loader-hooks.mjs`. |
| `loader-hooks.mjs` | Node `module.register` resolve hook mapping `@/*` to `src/*`, resolving extensionless relative imports inside `src/`, and redirecting native packages to `mocks/`. |
| `mocks/` | Lightweight controllable test doubles (`async-storage.mjs`, `expo-constants.mjs`, `expo-crypto.mjs`, `expo-linking.mjs`, `expo-router.mjs`, `expo-secure-store.mjs`, `react-native.mjs`, `supabase.mjs`). |
| `url-and-routes.test.mjs` | Unit tests for `httpUrl.ts`, `brandPath.ts`, `routeParams.ts`, and `maps.ts`. |
| `forms-and-validation.test.mjs` | Unit tests for `dealForm.ts`, `brandForm.ts`, `inquiryForm.ts`, `passwordPolicy.ts`, and `verificationRejectReasons.ts`. |
| `student-and-perks.test.mjs` | Unit tests for `studentVerification.ts`, `studentEmailDomain.ts`, `universities.ts`, and `studentPerks.ts`. |
| `deals-events-and-mappers.test.mjs` | Unit tests for `src/types/database.ts` mappers/lifecycles, `eventTiming.ts`, `useDeals.ts` filters, `useEvents.ts` filters, `usePartnerDeals.ts` metrics, and `tabBar.ts` layouts. |
| `concurrency-and-auth-storage.test.mjs` | Unit tests for `withTimeout.ts`, `keychainLock.ts`, `secureAuthStorage.ts` (chunking, fail-closed reads, Keychain options, no plaintext fallback), `authDeepLink.ts` (path allowlist, PKCE-only rejection of hash tokens, allowlisted error copy, cache clearing), `polyfillWebCrypto.ts`, `sanitizePostgrestSearch`, `assertValidUploadUserId`, and `appUpdate.ts`. |
| `structured-offers.test.mjs` | Unit tests for structured offers, Colombo off-peak windows (`dealForm.ts`), and structured `mapDeal` fields (`src/types/database.ts`). |
| `dialogs-and-autofill.test.mjs` | Unit tests for `appDialog.ts`, `autofillKeyboard.ts`, and `tabBar.ts` inset/slack helpers. |

## Key behaviors / dependencies

- Executed via `npm test`, which runs `node --experimental-strip-types --import ./tests/register-loader.mjs --test "tests/*.test.mjs" scripts/check-request-resume.mjs` using Node's built-in `node:test` and `node:assert/strict` (requires Node 22.6+; verified on Node 24).
- `mocks/supabase.mjs` intercepts `@/lib/supabase` so modules under test (`authDeepLink.ts`, `appUpdate.ts`, `studentPerks.ts`) run offline without creating a live Supabase client or `AppState` listeners.

## Conventions / gotchas

- Quote `"tests/*.test.mjs"` in `package.json` so Node's `--test` runner expands the glob reliably under Windows `cmd.exe`.
- Reset stateful mocks (`resetRnMock()`, `resetSupabaseMock()`, `resetSecureStoreMock()`, `resetAsyncStorageMock()`, `resetConstantsMock()`) in `beforeEach` blocks to keep tests isolated.
- Keep `loader-hooks.mjs` scoped to `src/` and `MOCK_MAP` so `node_modules` resolution remains unaffected.

## Related

- Parent: [../README.md](../README.md)
- Source layers: [../src/README.md](../src/README.md)
- Regression script: [../scripts/README.md](../scripts/README.md)
