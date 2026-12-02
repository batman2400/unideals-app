# supabase

Supabase CLI configuration, Edge Functions, and references to root-level SQL migrations for the shared Uni Deals backend.

## Contents

| File / dir | Purpose |
| --- | --- |
| `config.toml` | Configures JWT verification (`verify_jwt = true`) for `notify-students` and `notify-review-emails` Edge Function deployments. |
| `.temp/` | Holds local Supabase CLI project link state created by `supabase link` (do not commit or inspect secrets). |
| `functions/` | Deno-based Supabase Edge Functions triggered by Database Webhooks; see [functions/README.md](functions/README.md). |
| `migrations/` | Timestamped SQL migrations (structured offers & security hardening); see [migrations/README.md](migrations/README.md). |

### Root SQL migrations

Standalone SQL scripts live at the repository root (`../supabase_*.sql`) and are run manually in the Supabase SQL Editor against the shared Uni Deals project:

| Script | Purpose | Tables / RPCs / policies affected | Apply-order notes |
| --- | --- | --- | --- |
| `../supabase_app_update_policy.sql` | Creates the singleton store-update gate read on app launch and foreground resume (`id = 1`, `min_store_version`, `force_ota`). | Table `public.app_update_policy`; RLS policy `"Anyone can read the app update policy"`; `SELECT` granted to `anon, authenticated`. | Standalone and idempotent. Raise `min_store_version` only after the target build is live on both stores. |
| `../supabase_github_student_pack_perks.sql` | Seeds GitHub Student Developer Pack offers (`sort_order` 9–90, `is_active = true`, `last_verified_on = 2026-10-12`) without storing offer codes. | `INSERT` into `public.student_perks` (skips any `provider_name` already present). | Run after `public.student_perks` exists and **before** `../supabase_perk_categories.sql`. |
| `../supabase_sri_lanka_student_perks.sql` | Seeds Sri Lanka-relevant curated global student perks (`sort_order` 1–8) into `public.student_perks`. | `INSERT` into `public.student_perks` (idempotent on `provider_name`). | Run after `public.student_perks` table creation. |
| `../supabase_perk_categories.sql` | Groups global student perks into filterable categories (`Software`, `AI`, `Learning`, `Design`, `Cloud`, `Domains`, `Security`, `Productivity`, `Music`, `Video`). | `UPDATE` on `public.student_perks` by `provider_name`. | Run once **after** `../supabase_github_student_pack_perks.sql`. |
| `../supabase_perk_logo_urls.sql` | Populates `logo_url` on seeded `public.student_perks` rows. | `UPDATE` on `public.student_perks`. | Run after seeding perks (superseded on mobile by bundled assets in `assets/perk-logos/` where present). |
| `../supabase_location_support.sql` | Adds venue/online location columns to deals and events, updates public deal RPCs to append location fields, and updates event submission. | `public.deals` (`location_name`, `location_address`); `public.events` (`location_address`, `is_online`); `public.get_public_deals()`; `public.get_public_deal_by_id(BIGINT)`; `public.submit_pending_event(...)` (12-arg replaced by 14-arg); `NOTIFY pgrst, 'reload schema'`. | Run **after** `supabase_expired_online_codes.sql` and `supabase_reveal_deal_code_cutover.sql` (in `../unideals/`), and **before** `../supabase_hide_expired_public_deals.sql`. |
| `../supabase_hide_expired_public_deals.sql` | Rebuilds `get_public_deals()` to filter out non-approved and expired deals server-side even when `show_end_date` masks `end_time`. | `public.get_public_deals()` (`SECURITY DEFINER`, `STABLE`), granted to `anon, authenticated`. | Run **after** `../supabase_location_support.sql` because the query selects `d.location_name` and `d.location_address`. |
| `../supabase_push_notifications.sql` | Creates per-device Expo push token storage, own-row RLS policies, token upsert/unregister RPCs, and the student token query RPC. | Table `public.push_tokens` (`PK expo_push_token`, `push_tokens_user_id_idx`); own-row RLS policies for `authenticated`; `public.upsert_own_push_token(text, text)` & `public.unregister_push_token(text)` (`authenticated`); `public.list_student_push_tokens()` (`service_role` only). | Requires `public.user_roles` (`role = 'student'`). Run before deploying `notify-students` and creating `deals`/`events` webhooks. |
| `../supabase_webhook_http_request.sql` | Installs `pg_net` and defines `supabase_functions.http_request()` needed by the Supabase Dashboard Database Webhooks UI. | Extension `pg_net`; schema `supabase_functions`; trigger function `supabase_functions.http_request()`; grants to `postgres, anon, authenticated, service_role`. | Run before creating Dashboard HTTP Database Webhooks (`deals`/`events` → `notify-students`, `manual_verifications`/`brands` → `notify-review-emails`). |
| `../supabase_yearly_student_verification.sql` | Enforces 1-year student verification expiry, backfills `verified_at`, automates renewal timestamping, adds daily `pg_cron` cleanup, and permits yearly re-submission with the same student ID. | `public.user_roles` (`verified_at`, `user_roles_stale_student_verification_idx`); triggers `user_roles_stamp_verified_at` & `manual_verifications_stamp_verified_at`; RPCs `public.student_verification_is_current(uuid)` & `public.expire_stale_student_verifications()`; `pg_cron` job `expire-student-verifications-daily` (`15 3 * * *`); swaps `manual_verifications_active_student_id_idx` for `manual_verifications_inflight_student_id_idx`; `public.student_id_conflicts(text, uuid)`. | Requires `public.user_roles`, `public.manual_verifications`, and `public.normalize_student_id(text)`. Header comments instruct re-running `supabase_student_verification_admin_gate.sql` afterwards. |

## Key behaviors / dependencies

- `config.toml` sets `verify_jwt = true` for both `notify-students` and `notify-review-emails`; deploying either function requires linking `supabase/` to the shared Uni Deals project (`supabase link`, stored under `.temp/`) before running `supabase functions deploy`.
- `../supabase_location_support.sql` keeps `get_public_deal_by_id(BIGINT)` redacting `redemption_code` for non-admin/non-owning-partner callers and hiding expired deals from non-admin/non-partner callers.
- `../supabase_push_notifications.sql` uses `SECURITY DEFINER` on `upsert_own_push_token` and `unregister_push_token` so a shared device can reassign or remove an `expo_push_token` across account switches despite own-row RLS.
- `../supabase_webhook_http_request.sql` passes `{ type, table, schema, record, old_record }` via `net.http_post` (or `net.http_get`) with a default `5000` ms timeout.

## Conventions / gotchas

- Check comment headers for companion web-repo (`../unideals/`) prerequisites (`supabase_expired_online_codes.sql`, `supabase_reveal_deal_code_cutover.sql`, `supabase_student_verification_admin_gate.sql`). Other Edge Functions invoked by the mobile client (`delete-account`, `send-verification-otp`) are also hosted in `../unideals/`.
- `../supabase_location_support.sql` intentionally avoids a `CHECK` constraint requiring locations on In-Store deals because even `NOT VALID` constraints run on `UPDATE` and would break updates to legacy deals or older app builds.
- `../supabase_yearly_student_verification.sql` wraps `cron.unschedule` / `cron.schedule` in `DO` blocks ignoring `undefined_function` and `undefined_object` so it succeeds when `pg_cron` is absent; without `pg_cron`, expiry relies on clients invoking `expire_stale_student_verifications()` or checking `student_verification_is_current()`.
- Never commit the Supabase service-role key inside webhook SQL scripts or `config.toml`.

## Related

- Parent: [../README.md](../README.md)
- Child: [functions/README.md](functions/README.md)
- Child: [migrations/README.md](migrations/README.md)
