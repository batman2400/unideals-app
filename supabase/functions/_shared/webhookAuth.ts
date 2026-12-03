/**
 * Auth for Database Webhook calls.
 *
 * Webhooks send the legacy service-role JWT on `Authorization`. The project
 * also has the newer `sb_secret_` keys in `SUPABASE_SECRET_KEYS`, which do
 * not equal that JWT. `verify_jwt` already checks the signature before this
 * runs, so a service-role JWT for this project is enough.
 */

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  const len = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function decodeJwtPayload(
  token: string,
): { role?: unknown; ref?: unknown } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const padded = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
    return JSON.parse(atob(`${padded}${pad}`)) as { role?: unknown; ref?: unknown };
  } catch {
    return null;
  }
}

function projectRefsFrom(value: string): string[] {
  if (!value) return [];
  const refs = new Set<string>();
  const embedded = value.matchAll(/([a-z0-9]{20})\.supabase\.(?:co|in)/gi);
  for (const match of embedded) refs.add(match[1].toLowerCase());
  try {
    const label = new URL(value).hostname.split(".")[0] ?? "";
    if (/^[a-z0-9]{20}$/i.test(label)) refs.add(label.toLowerCase());
  } catch {
    // Not a URL. The regex above still covers a raw host.
  }
  return [...refs];
}

function configuredSecrets(serviceKey: string): string[] {
  const secrets: string[] = [];
  const add = (value: unknown, depth: number) => {
    if (depth > 4 || secrets.length > 20) return;
    if (typeof value === "string") {
      if (value.length >= 20) secrets.push(value);
      return;
    }
    if (value && typeof value === "object") {
      for (const nested of Object.values(value as Record<string, unknown>)) {
        add(nested, depth + 1);
      }
    }
  };
  add(serviceKey, 0);
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  if (!raw) return secrets;
  try {
    add(JSON.parse(raw), 0);
  } catch {
    // Malformed secret map. The legacy key still applies.
  }
  return secrets;
}

function isProjectServiceJwt(
  token: string,
  supabaseUrl: string,
  requestUrl: string,
): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || payload.role !== "service_role") return false;
  const tokenRef = typeof payload.ref === "string" ? payload.ref.toLowerCase() : "";
  if (!/^[a-z0-9]{20}$/.test(tokenRef)) return false;
  const expected = [...projectRefsFrom(supabaseUrl), ...projectRefsFrom(requestUrl)];
  if (expected.length === 0) return true;
  return expected.includes(tokenRef);
}

export function adminKey(serviceKey: string): string {
  if (serviceKey.split(".").length === 3) return serviceKey;
  const secret = configuredSecrets(serviceKey).find((value) =>
    value.startsWith("sb_secret_")
  );
  return secret ?? serviceKey;
}

export function isWebhookAuthorized(
  req: Request,
  serviceKey: string,
  webhookSecret: string,
  supabaseUrl: string,
): boolean {
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const apiKey = (req.headers.get("apikey") ?? "").trim();
  const presented = [bearer, apiKey].filter((value) => value.length > 0);
  const known = configuredSecrets(serviceKey);
  if (
    presented.some((value) => known.some((secret) => constantTimeEqual(value, secret)))
  ) {
    return true;
  }
  if (bearer && isProjectServiceJwt(bearer, supabaseUrl, req.url)) return true;
  const headerSecret = (req.headers.get("x-webhook-secret") ?? "").trim();
  return Boolean(
    webhookSecret && headerSecret && constantTimeEqual(headerSecret, webhookSecret),
  );
}
