const CONNECTION_DROPPED_MESSAGE = "Your connection dropped. Try again.";

export const supabaseMockState = {
  configured: true,
  minStoreVersionResult: { data: null, error: null },
  exchangeCodeImpl: async () => ({ error: null }),
  getSessionImpl: async () => ({ data: { session: null } }),
  setSessionImpl: async () => ({ error: null }),
  waitForForegroundImpl: async () => undefined,
  exchangeCalls: [],
  setSessionCalls: [],
};

export function resetSupabaseMock() {
  supabaseMockState.configured = true;
  supabaseMockState.minStoreVersionResult = { data: null, error: null };
  supabaseMockState.exchangeCodeImpl = async () => ({ error: null });
  supabaseMockState.getSessionImpl = async () => ({ data: { session: null } });
  supabaseMockState.setSessionImpl = async () => ({ error: null });
  supabaseMockState.waitForForegroundImpl = async () => undefined;
  supabaseMockState.exchangeCalls.length = 0;
  supabaseMockState.setSessionCalls.length = 0;
}

export function isConnectionDroppedError(error) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : "";
  return message.includes(CONNECTION_DROPPED_MESSAGE);
}

export function waitForForegroundConnection() {
  return supabaseMockState.waitForForegroundImpl();
}

export function toErrorMessage(error, fallback) {
  const raw =
    error instanceof Error && error.message
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : fallback;
  return raw.startsWith("AbortError: ")
    ? raw.slice("AbortError: ".length)
    : raw;
}

export const isSupabaseConfigured = true;

export const supabase = {
  auth: {
    exchangeCodeForSession(code) {
      supabaseMockState.exchangeCalls.push(code);
      return supabaseMockState.exchangeCodeImpl(code);
    },
    getSession() {
      return supabaseMockState.getSessionImpl();
    },
    setSession(tokens) {
      supabaseMockState.setSessionCalls.push(tokens);
      return supabaseMockState.setSessionImpl(tokens);
    },
  },
  from() {
    return {
      select() {
        return {
          eq() {
            return {
              async maybeSingle() {
                if (!supabaseMockState.configured) {
                  return { data: null, error: { message: "not configured" } };
                }
                if (typeof supabaseMockState.minStoreVersionResult === "function") {
                  return supabaseMockState.minStoreVersionResult();
                }
                return supabaseMockState.minStoreVersionResult;
              },
            };
          },
        };
      },
    };
  },
};
