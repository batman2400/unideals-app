# Uni Deals - Deployment & Rollback Playbook

Keep this open during any release or outage. Commands are copy-paste; replace
`<...>` values. Run `eas update --help` / `supabase --help` if a flag errors -
CLIs change between versions.

## Non-negotiables

1. Work on a branch + PR. Never commit directly to `main`.
2. Never edit live Supabase tables or RLS in the dashboard. Change staging
   first, save as a migration file, then apply that same file to production.

## Risk tiers (if unsure, go one tier up)

| Tier | Examples | Process |
| --- | --- | --- |
| Low | typo, colour, padding, FAQ text | branch -> test locally -> merge -> production OTA |
| Medium | new filter, UI change, crash fix | branch -> test on staging -> PR -> preview OTA -> intern smoke test -> merge -> production OTA |
| High | auth, student verification, QR redemption, RLS/schema, native package, `app.json` plugins/permissions, Expo SDK, Sentry | staging -> native build -> TestFlight + Play internal -> full smoke test -> staged rollout -> watch 24h |

Anything touching `app.json` plugins/permissions or native dependencies is
High automatically: OTA cannot deliver it. `runtimeVersion` policy is
`appVersion`, so a native change needs a version bump + new build.

## Environments

| | Supabase | Mobile | Web (Vercel, Vite) |
| --- | --- | --- | --- |
| Local | staging project | `.env` (gitignored) | `.env.local` |
| Staging | `unideals-staging` | EAS env `preview`, channel `preview` | Vercel **Preview** env vars |
| Production | live project | EAS env `production`, channel `production` | Vercel **Production** env vars |

`.env` must point at **staging** for day-to-day local work, never production.

### One-time EAS environment setup

`EXPO_PUBLIC_*` values are bundled into the app, so they are not secrets
(use `plaintext` visibility; the anon key is public by design).

```powershell
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value https://<STAGING-REF>.supabase.co --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <STAGING-ANON-KEY> --visibility plaintext
eas env:list preview
eas env:list production   # confirm these point at the LIVE project
```

Web: set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` separately for Vercel
Preview (staging values) and Production (live values).

## Mobile releases

### JS-only change -> preview OTA (Medium tier, before QA)

```powershell
npm run typecheck
eas update --channel preview --environment preview --message "<what changed>"
```

Intern tests on the preview build (built once per runtime version).

### Production OTA (after QA sign-off, merged to `main`)

Low risk, all users:

```powershell
npm run typecheck
eas update --channel production --environment production --message "<what changed>"
```

Core flows (auth/QR/verification) - staged, watch Sentry, then widen:

```powershell
eas update --channel production --environment production --rollout-percentage 10 --message "<what changed>"
```

### OTA rollback (git revert does NOT undo a shipped OTA)

```powershell
eas update:list --branch production          # find the last good update
eas update:rollback                          # roll back to previous / embedded update (interactive)
eas update:republish --group <GOOD-GROUP-ID> # or republish a known-good update
eas update:revert-update-rollout             # abort an in-progress percentage rollout
```

### Native build (High tier only)

Bump `version` in `app.json` first (new runtime version), then:

```powershell
npm run build:preview:android          # internal APK for QA
eas build --profile preview --platform ios
npm run build:production               # production, both platforms
eas submit --profile production --platform all
```

Stores: TestFlight + Play **internal** testing first. Promote on Play to
**production** with a staged % rollout; use iOS Phased Release.

## Supabase

Never run `supabase db push` / `functions deploy` without first confirming
which project the folder is linked to:

```powershell
supabase projects list         # the linked project is marked
Get-Content supabase\.temp\project-ref
```

### One-time: baseline migration from the live schema (read-only on live)

Requires Docker Desktop. Run once, from the repo root:

```powershell
supabase login
supabase link --project-ref <LIVE-REF>
supabase db pull               # writes supabase/migrations/<ts>_remote_schema.sql
```

Notes:
- `db pull` only writes a local file. It may ask to update the remote
  migration history table - answering yes writes a row to
  `supabase_migrations` on live (harmless, but be aware).
- Default pull covers the `public` schema. Storage/auth policies need e.g.
  `supabase db pull --schema storage,auth`. Review the file before committing.
- Edge function secrets, auth providers/redirect URLs and storage buckets are
  NOT in migrations - configure them by hand on staging.

### Seed staging from the baseline

```powershell
supabase link --project-ref <STAGING-REF>
supabase db push               # applies the baseline to the empty staging project
```

### Every schema/RLS change afterwards

```powershell
supabase link --project-ref <STAGING-REF>
supabase migration new <short_name>      # edit the new .sql file
supabase db push                         # apply to staging, test with the app

# after QA sign-off:
supabase link --project-ref <LIVE-REF>
supabase db push --dry-run               # read the plan
supabase db push
supabase link --project-ref <STAGING-REF>   # link back to staging by default
```

Rules: migrations must be backward compatible with older app versions still
in users' hands (add first, remove later; never rename/drop in the same
release). Write a reverse migration before you apply anything to live.

### Edge functions

```powershell
supabase functions deploy notify-students --project-ref <STAGING-REF>
supabase functions deploy notify-review-emails --project-ref <STAGING-REF>
# production only after staging verification, with --project-ref <LIVE-REF>
```

### DB rollback

There is no undo. Apply a new reverse migration through the same
staging -> production path. For an emergency RLS lockout, apply the prepared
reverse migration immediately rather than editing in the dashboard.

## Smoke test (intern, ~5 min, iOS + Android)

1. Sign up / log in
2. Student verification
3. Browse deals
4. Generate 30s QR pass
5. Merchant scan -> redemption succeeds

No merge to `main` until all five pass.

## Triage

- P0 (app/QR/login down): hotfix now, staged rollout, notify merchants
- P1 (annoying bug): weekly patch
- P2 (feature): bi-weekly release
- Avoid major releases on Fridays or right before a campus campaign.
