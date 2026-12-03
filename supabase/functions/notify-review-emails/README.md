# notify-review-emails

Edge Function that notifies admins when a student verification, brand application, or campus event awaits review, and emails plus pushes applicants when a verification or brand application is decided.

## Contents

| File / dir | Purpose |
| --- | --- |
| `index.ts` | Deno HTTP handler validating `service_role` webhook requests for `manual_verifications` and `brands`, sending Resend emails and Expo push notifications. |

## Key behaviors / dependencies

- **Auth & validation**: Requires `POST` (`405` otherwise), constant-time Bearer token matching `SUPABASE_SERVICE_ROLE_KEY` (or optional `x-webhook-secret` matching `WEBHOOK_SECRET`, `403` otherwise), and valid JSON `{ type, table, schema, record, old_record }` (`400` otherwise).
- **Environment variables**: Requires `RESEND_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` (`500` if any are empty); optionally reads `ADMIN_NOTIFY_EMAIL` (defaults to `unideals.lk@gmail.com`) and `WEBHOOK_SECRET`.
- **Email delivery**: Posts HTML emails to `https://api.resend.com/emails` (8 s timeout, CR/LF stripped from `subject` via `sanitizeHeader`) from `Uni Deals <support@updates.unideals.co>` with `reply_to: unideals.lk@gmail.com`.
- **Applicant lookup**: Resolves applicant email and `user_metadata.full_name` via `supabase.auth.admin.getUserById(userId)` (falling back to `record.contact_email` on `manual_verifications`); when email is missing, still dispatches user push notifications.
- **Push delivery & cleanup**: Queries `public.push_tokens` by `user_id`, sends Expo pushes in 100-item chunks (`AbortSignal.timeout(8000)`, `channelId: "deals-events"`, `body` clipped to 160 characters, `data.type` set to `"verification"` or `"brand_application"`), and deletes `DeviceNotRegistered` tokens in 100-item chunks.
- **`manual_verifications` transitions**:
  - `method === "manual"` entering `status = "pending"`, or `method === "email_otp"` entering `status = "awaiting_confirmation"` (`INSERT` or `UPDATE` from another status): emails `ADMIN_NOTIFY_EMAIL` (default `unideals.lk@gmail.com`) with queue, institution, type, student ID, and contact email. University email OTP does not self-approve; it waits in the admin queue.
  - `UPDATE` with either review method transitioning to `status = "approved"` (`user_id` required): emails and pushes applicant (`"Student ID verified"`).
  - `UPDATE` transitioning to `status = "rejected"` (`user_id` required): emails and pushes applicant with `reject_reason` (or default fallback).
- **`events` transitions**: entering `status = "pending"` (`INSERT` or `UPDATE` from non-`pending`) emails `ADMIN_NOTIFY_EMAIL` with title, start time, place, and host. Approval still goes to `send-event-approved` and student pushes stay on `notify-students`.
- **`brands` transitions**:
  - Entering `status = "pending"` (`INSERT` or `UPDATE` from non-`pending`): emails `ADMIN_NOTIFY_EMAIL` with brand name, category, contact info, website, Instagram, and TikTok handles.
  - `UPDATE` from `old_record.status === "pending"` with `applicant_user_id` to `"approved"` or `"rejected"`: emails and pushes applicant (`"Brand application approved"` or `"Brand application update"` with optional `rejection_reason`).
- Unhandled tables or non-review status changes return `200` with `{ ok: true, skipped: true, reason }`.

## Conventions / gotchas

- On `manual_verifications`, rejection notifications trigger for any `UPDATE` into `"rejected"` regardless of `method` (so admins can reject stalled `email_otp` requests). Approval mail covers both `manual` and `email_otp`.
- On `brands`, applicant decision notifications require `old_record.status === "pending"`; updating a brand directly to `"approved"` or `"rejected"` from another status is skipped.
- `emailAndPush` runs email and Expo push delivery in parallel via `Promise.allSettled`: a Resend failure no longer blocks the applicant push alert and only returns `502` if both channels fail (`emailed === false && pushSent === 0`).
- All interpolated record fields (`institution`, `studentId`, `brandName`, `reason`, etc.) are passed through `escapeHtml` before building the Resend HTML body.

## Related

- Parent: [../README.md](../README.md)
- Sibling: [../notify-students/README.md](../notify-students/README.md)
