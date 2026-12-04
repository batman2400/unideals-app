/**
 * usePartnerBrand
 *
 * Port of the web app's `src/lib/partnerBrand.js` `getPartnerBrand`.
 * Resolves the brand assigned to a partner via `partner_profiles` → `brands`.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { supabase, toErrorMessage } from "@/lib/supabase";
import { REQUEST_TIMEOUT_MS, withTimeout } from "@/lib/withTimeout";

export interface PartnerBrand {
  brandId: string | null;
  brandName: string | null;
  logoUrl: string | null;
  source: "brands_table" | "partner_profiles_legacy" | null;
}

export interface UsePartnerBrandResult extends PartnerBrand {
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

interface BrandJoin {
  id: string;
  name: string;
  logo_url: string | null;
}

interface PartnerProfileJoinRow {
  brand_id: string | null;
  brand_name: string | null;
  brands: BrandJoin | BrandJoin[] | null;
}

export const PARTNER_BRAND_REQUIRED_MESSAGE =
  "No brand is assigned to this partner account yet. Please contact an admin to be assigned a brand before creating deals.";

/** Legacy `brand_name` with no `partner_profiles.brand_id`. Insert RLS requires the id. */
export const PARTNER_BRAND_LINK_MESSAGE =
  "Your brand name is saved, but it is not linked to a brand record yet. Ask an admin to link it before publishing deals.";

/**
 * PostgREST can embed an unrelated `brands` row when the relationship is
 * ambiguous (the first brand in the table, not this partner's). Only the row
 * whose id matches `partner_profiles.brand_id` is safe to publish with.
 */
export function matchingJoinedBrand(
  brandId: string | null | undefined,
  brands: BrandJoin | BrandJoin[] | null | undefined,
): BrandJoin | null {
  if (!brandId || !brands) return null;
  const list = Array.isArray(brands) ? brands : [brands];
  return list.find((brand) => brand?.id === brandId) ?? null;
}

export async function getPartnerBrand(
  userId: string | undefined | null,
): Promise<PartnerBrand & { error: string | null }> {
  if (!userId) {
    return {
      brandId: null,
      brandName: null,
      logoUrl: null,
      source: null,
      error: "Partner account could not be resolved.",
    };
  }

  let data: unknown;
  let error: unknown;
  try {
    const res = await withTimeout(
      supabase
        .from("partner_profiles")
        .select(
          `
          brand_id,
          brand_name,
          brands (
            id,
            name,
            logo_url
          )
        `,
        )
        .eq("user_id", userId)
        .limit(1),
      REQUEST_TIMEOUT_MS,
      "Couldn't load your brand profile.",
    );
    const rows = Array.isArray(res.data) ? res.data : res.data ? [res.data] : [];
    data = rows[0] ?? null;
    error = res.error;
  } catch (caught) {
    error = caught;
  }

  if (error) {
    return {
      brandId: null,
      brandName: null,
      logoUrl: null,
      source: null,
      error: toErrorMessage(error, "Could not load partner brand."),
    };
  }

  const profile = data as PartnerProfileJoinRow | null;
  const brandId = profile?.brand_id ?? null;
  const legacyName = profile?.brand_name?.trim() || null;
  const joined = matchingJoinedBrand(brandId, profile?.brands);

  if (joined?.id && joined.name?.trim()) {
    return {
      brandId: joined.id,
      brandName: joined.name.trim(),
      logoUrl: joined.logo_url,
      source: "brands_table",
      error: null,
    };
  }

  if (brandId) {
    try {
      const direct = await withTimeout(
        supabase
          .from("brands")
          .select("id, name, logo_url")
          .eq("id", brandId)
          .maybeSingle(),
        REQUEST_TIMEOUT_MS,
        "Could not load partner brand.",
      );
      const row = direct.data as BrandJoin | null;
      if (!direct.error && row?.id && row.name?.trim()) {
        return {
          brandId: row.id,
          brandName: row.name.trim(),
          logoUrl: row.logo_url,
          source: "brands_table",
          error: null,
        };
      }
    } catch {
      // The profile already has the id deals RLS checks. A name is enough to publish.
    }

    if (legacyName) {
      return {
        brandId,
        brandName: legacyName,
        logoUrl: null,
        source: "brands_table",
        error: null,
      };
    }

    return {
      brandId,
      brandName: null,
      logoUrl: null,
      source: null,
      error: "Your brand record could not be loaded. Check your connection and try again.",
    };
  }

  if (legacyName) {
    return {
      brandId: null,
      brandName: legacyName,
      logoUrl: null,
      source: "partner_profiles_legacy",
      error: PARTNER_BRAND_LINK_MESSAGE,
    };
  }

  return {
    brandId: null,
    brandName: null,
    logoUrl: null,
    source: null,
    error: PARTNER_BRAND_REQUIRED_MESSAGE,
  };
}

const EMPTY: PartnerBrand = {
  brandId: null,
  brandName: null,
  logoUrl: null,
  source: null,
};

export function usePartnerBrand(
  userId: string | undefined | null,
): UsePartnerBrandResult {
  const [brand, setBrand] = useState<PartnerBrand>(EMPTY);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async (): Promise<void> => {
    const requestId = ++requestRef.current;
    if (!userId) {
      setBrand(EMPTY);
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const result = await getPartnerBrand(userId);
    if (requestId !== requestRef.current) return;

    setBrand({
      brandId: result.brandId,
      brandName: result.brandName,
      logoUrl: result.logoUrl,
      source: result.source,
    });
    setError(result.error);
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  return {
    ...brand,
    isLoading,
    error,
    refresh: load,
  };
}
