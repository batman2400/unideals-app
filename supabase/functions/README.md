# functions

Deno Supabase Edge Functions that send Expo push notifications and transactional Resend emails in response to Database Webhooks.

## Contents

| File / dir | Purpose |
| --- | --- |
| `notify-review-emails/` | Emails admins on pending student verifications, brand applications, and event submissions, and emails + pushes applicants on approval or rejection; see [notify-review-emails/README.md](notify-review-emails/README.md). |
| `notify-students/` | Broadcasts Expo push notifications to all registered student devices when a deal or event becomes `approved`; see [notify-students/README.md](notify-students/README.md). |

## Key behaviors / dependencies

- Both functions are configured with `verify_jwt = true` in [../config.toml](../config.toml) and additionally decode the `Authorization: Bearer <token>` JWT payload in code to require `role === "service_role"` (returning `403` otherwise).
- Both functions are invoked via `POST` from Supabase Database Webhooks powered by `supabase_functions.http_request()` (defined in `../../supabase_webhook_http_request.sql`) using `{ type, table, schema, record, old_record }` JSON payloads.
- Both functions import `createClient` from `https://esm.sh/@supabase/supabase-js@2.49.1` and send push notifications to `https://exp.host/--/api/v2/push/send` using Android `channelId: "deals-events"` and `sound: "default"`.
- Both functions prune dead tokens from `public.push_tokens` when Expo returns a ticket with `details.error === "DeviceNotRegistered"`.

## Conventions / gotchas

- Client requests without a `service_role` JWT return `403`.
- Other Edge Functions called by the mobile app (`delete-account`, `send-verification-otp`) are hosted and deployed from the companion website repo (`../unideals`), not this directory.
- Deploy individually from the project after `supabase link`: `supabase functions deploy notify-students` and `supabase functions deploy notify-review-emails`.
- Keep `channelId: "deals-events"` aligned with the existing Android notification channel so store builds do not need a channel update.

## Related

- Parent: [../README.md](../README.md)
- Child: [notify-review-emails/README.md](notify-review-emails/README.md)
- Child: [notify-students/README.md](notify-students/README.md)
