# md

Free-standing architecture and implementation reference notes for Uni Deals mobile.

## Contents

| File / dir | Purpose |
| --- | --- |
| `REVEAL_PROMO_CODE.md` | App ticket "Promo-code Reveal (Batch A3)" (a launch-hardening workstream from `LAUNCH_HARDENING_PLAYBOOK.md`): moves the student's online promo code from the deal-detail fetch to the `reveal_online_deal_code` RPC, defining ship order, RPC contract, files to change, UI logic, error copy, and test steps. |
| `UNIDEALS_TECHNICAL_MASTER_PLAN.md` | Comprehensive technical architecture & execution master plan covering schema, auth, roles, structured offers, verification, push notifications, and SDK 58 mobile design choices (mirrored at repo root by `TECHNICAL_MASTER_PLAN.md` / `UniDeals_Technical_Master_Plan.pdf`). |

## Key behaviors / dependencies

- Documents Supabase RPCs: `reveal_online_deal_code` (arg `target_deal_id` bigint; requires `user_roles.is_verified`; rate limit proposed at 15 per 10 minutes and 50 per day; inserts a `reveal` row in `online_code_events`, a web-repo analytics table), `get_public_deal_by_id` (to return `redemption_code = NULL` for students after cutover), `log_online_code_event` (`copy` / `click_through`), `generate_instore_ticket`, `get_public_deals`.
- Cross-repo dependencies (website repo, not in this app): `supabase_reveal_deal_code.sql` (additive, stated as applied) and `supabase_reveal_deal_code_cutover.sql` (deferred until the store build is live).
- Links to `../REMAINING_WORK.md` (cutover is its step 16) and names `unideals/LAUNCH_HARDENING_PLAYBOOK.md` in the website repo.
- Code files it references: `app/deal/[id].tsx`, `src/lib/useDeals.ts`, `src/types/database.ts`, `app/create-deal.tsx`, `app/edit-deal/[id].tsx`.

## Conventions / gotchas

- The ticket's "Today" section is out of date: `app/deal/[id].tsx` now calls `supabase.rpc("reveal_online_deal_code", { target_deal_id })` in `handleReveal`, stores the returned code in state, and logs only `copy` and `click_through` via `log_online_code_event`.
- Ship order matters: the cutover SQL must run only after a store build with the RPC-based Reveal is live, otherwise old builds show a blank code.

## Related

- Parent: [../README.md](../README.md)
- [../scripts/README.md](../scripts/README.md)
- [../app-store/README.md](../app-store/README.md)
- [../play-store/README.md](../play-store/README.md)
