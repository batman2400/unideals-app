# notify-students

Edge Function that broadcasts Expo push notifications to registered student devices whenever a deal or event is newly approved.

## Contents

| File / dir | Purpose |
| --- | --- |
| `index.ts` | Deno HTTP handler validating `service_role` webhook payloads for `deals` and `events`, fetching student push tokens, and sending chunked Expo push batches. |

## Key behaviors / dependencies

- **Auth & validation**: Requires `POST` (`405` otherwise), decoded JWT `role === "service_role"` (`403` otherwise), and valid JSON `{ type, table, schema, record, old_record }` (`400` otherwise).
- **Approval gate**: Only proceeds when `record.status` (case-insensitive) is `"approved"` on `INSERT`, or on `UPDATE` where `old_record.status` was not `"approved"`; otherwise returns `200 { ok: true, skipped: true, reason: "not_newly_approved" }`.
- **Supported tables & payloads**:
  - `deals`: requires `record.id`; sends `{ title: "New deal", body: "<brand> · <discount> — <title>" (or title fallback), sound: "default", channelId: "deals-events", data: { type: "deal", id } }`.
  - `events`: requires `record.id`; sends `{ title: "New event", body: record.title || "A new campus event", sound: "default", channelId: "deals-events", data: { type: "event", id } }`.
  - Unsupported tables or records missing `id` return `200 { ok: true, skipped: true, reason: "unsupported_table" }`.
- **Environment variables**: Requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (`500` if missing).
- **Token lookup**: Calls the `service_role`-only RPC `list_student_push_tokens()` (from `../../../supabase_push_notifications.sql`) and deduplicates returned tokens.
- **Push delivery & cleanup**: Chunks messages into batches of `EXPO_CHUNK_SIZE = 100`, POSTs each batch to `https://exp.host/--/api/v2/push/send`, and deletes any tokens returning `details.error === "DeviceNotRegistered"` from `public.push_tokens`.

## Conventions / gotchas

- Depends on `list_student_push_tokens()` joining `public.push_tokens` with `public.user_roles` (`role = 'student'`); partner and admin tokens are excluded even if stored in `push_tokens`.
- If an Expo batch HTTP request returns a non-OK status, the function aborts immediately with `502` (`{ error: "Expo push failed", status, detail }`) before running the `public.push_tokens` delete for `deadTokens` collected from earlier chunks.
- `list_student_push_tokens()` row parsing accepts either plain string tokens or `{ expo_push_token }` objects.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../notify-review-emails/README.md](../notify-review-emails/README.md)
