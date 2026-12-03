# migrations

Ordered SQL migrations applied via Supabase CLI (`supabase db push`) or the Supabase SQL Editor for the shared Uni Deals backend.

## Contents

| File / dir | Purpose |
| --- | --- |
| `20261128000000_structured_offers.sql` | Introduces structured offer columns (`min_spend`, `sale_extra_percent`, `freebie_kind`, `offpeak_days`, `offpeak_start`, `offpeak_end`), `deal_offpeak_is_open(...)`, updates `get_public_deals()` / `get_public_deal_by_id()` / `generate_instore_ticket()` / `reveal_online_deal_code()` / `validate_instore_ticket()` / `record_partner_redemption_scan()`. |
| `20261202000000_security_hardening.sql` | Additive idempotent security hardening migration bounding `generate_instore_ticket` expiry duration, enforcing current student verification and partner `brand_id` ownership in `reveal_online_deal_code`, locking `validate_instore_ticket` (`FOR UPDATE` + `WHERE redeemed_at IS NULL`) and scoping by `brand_id`, validating Expo push tokens and capping 10 devices per user in `upsert_own_push_token`, gating arbitrary-UUID lookups in `student_verification_is_current` / `expire_stale_student_verifications` / `student_id_conflicts`, pinning `search_path` on `stamp_student_verified_at`, validating URLs in `submit_pending_event`, and revoking direct client `EXECUTE` on `supabase_functions.http_request()`. |
| `20261202150000_fix_ticket_code_ambiguity.sql` | Replaces `generate_instore_ticket` so the code-uniqueness check qualifies `student_redemption_tickets.ticket_code`. The unqualified name collided with the function's `RETURNS TABLE` column and raised `column reference "ticket_code" is ambiguous`. |
| `20261202160000_review_email_webhooks.sql` | Restores `EXECUTE` on `supabase_functions.http_request()` for `authenticated` so review webhooks fire, and clones the verification mail hook onto `public.events` inserts and updates. |

## Key behaviors / dependencies

- `20261128000000_structured_offers.sql` drops and recreates `get_public_deals()` and `get_public_deal_by_id(BIGINT)` because PostgreSQL cannot `CREATE OR REPLACE` when adding `OUT` columns.
- `20261202000000_security_hardening.sql` is idempotent and supersedes earlier function bodies from `20261128000000_structured_offers.sql`, `../supabase_push_notifications.sql`, `../supabase_yearly_student_verification.sql`, `../supabase_location_support.sql`, and `../supabase_webhook_http_request.sql` without breaking existing function signatures.

## Conventions / gotchas

- Apply `20261128000000_structured_offers.sql` and prerequisite root SQL scripts before applying `20261202000000_security_hardening.sql`.
- Databases that already ran `20261202000000_security_hardening.sql` still need `20261202150000_fix_ticket_code_ambiguity.sql`. Editing the earlier file does not update a function that is already deployed.
- Never embed raw `service_role` keys or environment secrets inside migration files.

## Related

- Parent: [../README.md](../README.md)
- Edge Functions: [../functions/README.md](../functions/README.md)
