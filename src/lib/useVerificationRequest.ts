import { useCallback, useEffect, useRef, useState } from "react";

import { supabase, toErrorMessage } from "@/lib/supabase";
import { REQUEST_TIMEOUT_MS, withTimeout } from "@/lib/withTimeout";

export function isVerificationInFlight(status: string | null | undefined): boolean {
  return status === "pending" || status === "awaiting_confirmation";
}

export interface StudentVerificationRequest {
  id: string;
  status: string;
  method: string | null;
  rejectReason: string | null;
}

interface VerificationRequestRow {
  id: string | number;
  status: string;
  method: string | null;
  reject_reason: string | null;
}

/**
 * Only treat the latest verification attempt as active when it is pending,
 * awaiting email confirmation, or rejected. If the latest attempt was
 * approved, older rejections from prior years must not surface on renewal.
 */
export function activeVerificationRequestFromRow(
  row: VerificationRequestRow | null | undefined,
): StudentVerificationRequest | null {
  if (!row) return null;
  if (
    row.status !== "pending" &&
    row.status !== "awaiting_confirmation" &&
    row.status !== "rejected"
  ) {
    return null;
  }
  return {
    id: String(row.id),
    status: row.status,
    method: row.method ?? null,
    rejectReason: row.reject_reason ?? null,
  };
}

export function useStudentVerificationRequest(
  userId: string | undefined,
  enabled: boolean,
) {
  const [request, setRequest] = useState<StudentVerificationRequest | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef(true);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!userId || !enabled) {
      setRequest(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const { data: rows, error: queryError } = await withTimeout(
        supabase
          .from("manual_verifications")
          .select("id, status, method, reject_reason")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1),
        REQUEST_TIMEOUT_MS,
        "Could not load your verification status.",
      );
      if (!activeRef.current || requestId !== requestIdRef.current) return;

      if (queryError) {
        setError(
          toErrorMessage(queryError, "Could not load your verification status."),
        );
        return;
      }

      const row = ((Array.isArray(rows) ? rows[0] : rows) ??
        null) as VerificationRequestRow | null;
      setError(null);
      setRequest(activeVerificationRequestFromRow(row));
    } catch (caught) {
      if (!activeRef.current || requestId !== requestIdRef.current) return;
      setError(
        toErrorMessage(caught, "Could not load your verification status."),
      );
    } finally {
      if (activeRef.current && requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [userId, enabled]);

  useEffect(() => {
    activeRef.current = true;
    void refresh();
    return () => {
      activeRef.current = false;
    };
  }, [refresh]);

  return {
    request,
    isLoading,
    error,
    refresh,
    isInFlight: isVerificationInFlight(request?.status),
  };
}
