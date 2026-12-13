/**
 * Sends Expo pushes to every student device when a deal is published or an
 * event is approved. Invoked only by Supabase Database Webhooks using the
 * service-role JWT — clients must not call this function.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.120.0";

import { adminKey, isWebhookAuthorized } from "../_shared/webhookAuth.ts";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_CHUNK_SIZE = 100;
const ANDROID_CHANNEL_ID = "deals-events";
const FETCH_TIMEOUT_MS = 8000;

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: Record<string, unknown> | null;
  old_record?: Record<string, unknown> | null;
}

interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  sound: "default";
  channelId: string;
  data: { type: "deal" | "event"; id: string };
}

interface ExpoTicket {
  status?: string;
  message?: string;
  details?: { error?: string };
}

interface PushTokenRow {
  expo_push_token: string | null;
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return "";
}

const SCHEDULED_GRACE_MS = 5 * 60 * 1000;

function isScheduledFuture(iso: unknown, nowMs = Date.now()): boolean {
  const value = asString(iso);
  if (!value) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp > nowMs + SCHEDULED_GRACE_MS;
}

function isNewlyApproved(
  type: string | undefined,
  record: Record<string, unknown> | null | undefined,
  oldRecord: Record<string, unknown> | null | undefined,
): boolean {
  if (asString(record?.status).toLowerCase() !== "approved") return false;
  if (type === "INSERT") return true;
  if (type === "UPDATE") {
    const previousStatus = asString(oldRecord?.status).toLowerCase();
    // Unpausing an already-live deal must not re-broadcast a duplicate alert.
    return previousStatus !== "approved" && previousStatus !== "paused";
  }
  return false;
}

function buildMessage(
  table: string | undefined,
  record: Record<string, unknown>,
): ExpoMessage | null {
  const id = asString(record.id);
  if (!id) return null;

  if (table === "deals") {
    const brand = asString(record.brand);
    const discount = asString(record.discount);
    const title = asString(record.title) || "New student offer";
    const lead = [brand, discount].filter(Boolean).join(" · ");
    const comingSoon = isScheduledFuture(record.start_time);
    return {
      to: "",
      title: comingSoon ? "Deal coming soon" : "New deal",
      body: lead ? `${lead} — ${title}` : title,
      sound: "default",
      channelId: ANDROID_CHANNEL_ID,
      data: { type: "deal", id },
    };
  }

  if (table === "events") {
    const title = asString(record.title) || "A new campus event";
    const comingSoon = isScheduledFuture(record.publish_at);
    return {
      to: "",
      title: comingSoon ? "Event coming soon" : "New event",
      body: title,
      sound: "default",
      channelId: ANDROID_CHANNEL_ID,
      data: { type: "event", id },
    };
  }

  return null;
}

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const webhookSecret = Deno.env.get("WEBHOOK_SECRET") ?? "";
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: "Server misconfigured" }, 500);
  }

  if (!isWebhookAuthorized(req, serviceKey, webhookSecret, supabaseUrl)) {
    return jsonResponse({ error: "Forbidden" }, 403);
  }

  let payload: WebhookPayload;
  try {
    payload = (await req.json()) as WebhookPayload;
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  if (!isNewlyApproved(payload.type, payload.record, payload.old_record)) {
    return jsonResponse({ ok: true, skipped: true, reason: "not_newly_approved" });
  }

  const record = payload.record;
  if (!record) {
    return jsonResponse({ ok: true, skipped: true, reason: "missing_record" });
  }

  const template = buildMessage(payload.table, record);
  if (!template) {
    return jsonResponse({ ok: true, skipped: true, reason: "unsupported_table" });
  }

  const supabase = createClient(supabaseUrl, adminKey(serviceKey), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: tokenRows, error: tokenError } = await supabase.rpc(
    "list_student_push_tokens",
  );

  if (tokenError) {
    console.error("Failed to list push tokens:", tokenError.message);
    return jsonResponse({ error: "Could not load push recipients" }, 500);
  }

  const tokens = [
    ...new Set(
      (tokenRows ?? []).flatMap((row) => {
        if (typeof row === "string" && row.length > 0) return [row];
        if (row && typeof row === "object") {
          const token = (row as PushTokenRow).expo_push_token ?? "";
          return token.length > 0 ? [token] : [];
        }
        return [];
      }),
    ),
  ];

  if (tokens.length === 0) {
    return jsonResponse({ ok: true, sent: 0 });
  }

  const messages: ExpoMessage[] = tokens.map((to) => ({ ...template, to }));
  const groups = chunk(messages, EXPO_CHUNK_SIZE);
  const deadTokens: string[] = [];
  let sent = 0;
  let failedChunks = 0;

  for (const group of groups) {
    try {
      const expoResponse = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(group),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!expoResponse.ok) {
        const detail = await expoResponse.text();
        console.error(
          `Expo push chunk failed (${expoResponse.status}):`,
          detail,
        );
        failedChunks += 1;
        continue;
      }

      const body = (await expoResponse.json()) as { data?: ExpoTicket[] };
      const tickets = body.data ?? [];
      tickets.forEach((ticket, index) => {
        if (ticket.status === "ok") {
          sent += 1;
          return;
        }
        if (ticket.details?.error === "DeviceNotRegistered") {
          const token = group[index]?.to;
          if (token) deadTokens.push(token);
        }
      });
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : String(caught);
      console.error("Expo push chunk request error:", msg);
      failedChunks += 1;
    }
  }

  for (const deadGroup of chunk(deadTokens, EXPO_CHUNK_SIZE)) {
    const { error: deleteError } = await supabase
      .from("push_tokens")
      .delete()
      .in("expo_push_token", deadGroup);
    if (deleteError) {
      console.error("Could not prune dead push tokens:", deleteError.message);
    }
  }

  if (failedChunks === groups.length) {
    return jsonResponse(
      { error: "Push notification dispatch failed", pruned: deadTokens.length },
      502,
    );
  }

  return jsonResponse({
    ok: true,
    sent,
    pruned: deadTokens.length,
    failedChunks,
  });
});
