import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Flag,
  Store,
  Ticket,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";

import { Button } from "@/components/Button";
import { CoverImage } from "@/components/CoverImage";
import { DealStatusChip, SaveDealButton } from "@/components/DealCard";
import { LocationRow } from "@/components/LocationRow";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import {
  formatDealVisibleSchedule,
  formatLaunchDate,
  isComingSoonDeal,
  isExpiredDeal,
} from "@/lib/eventTiming";
import { asHttpUrl } from "@/lib/httpUrl";
import { asRouteId } from "@/lib/routeParams";
import { brandHubPath } from "@/lib/brandPath";
import {
  defaultOfferNote,
  formatDiscountLabel,
  fullOfferTerms,
  isOfferWindowOpen,
  isRedundantDealCopy,
  nextOfferWindowLabel,
  titleIncludesDiscount,
} from "@/lib/dealForm";
import { supabase, toErrorMessage } from "@/lib/supabase";
import { useDeal } from "@/lib/useDeals";
import { usePartnerBrand } from "@/lib/usePartnerBrand";
import { useSavedDeals } from "@/lib/useSavedDeals";
import { useStudentVerificationRequest } from "@/lib/useVerificationRequest";
import { REQUEST_TIMEOUT_MS, withTimeout } from "@/lib/withTimeout";
import { colors, mediaAspectRatio, radius, spacing } from "@/theme";
import {
  TICKET_URI_PREFIX,
  type InstoreTicketRow,
  type OnlineCodeEventType,
} from "@/types/database";

const TICKET_DURATION_MINUTES = 10;

export default function DealDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = asRouteId(rawId);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isVerified, role, user, isVerificationExpired } =
    useAuth();

  const accessKey = [
    isAuthenticated ? "auth" : "anon",
    role ?? "student",
    isVerified ? "verified" : "unverified",
  ].join(":");

  const { deal, isLoading, error, refresh } = useDeal(id || undefined, accessKey);
  const { savedIds, isLoading: savedLoading, toggleSave } = useSavedDeals();
  const { brandName } = usePartnerBrand(
    role === "partner" ? user?.id : null,
  );
  const dealId = Number(id);
  const isSaved = Number.isFinite(dealId) && savedIds.has(dealId);

  const isOwningPartner =
    role === "partner" &&
    Boolean(
      deal &&
        brandName &&
        deal.brand.trim().toLowerCase() === brandName.trim().toLowerCase(),
    );
  const canRevealRedemption =
    role === "admin" ||
    isOwningPartner ||
    (role === "student" && isAuthenticated && isVerified);
  const showVerificationWall = !canRevealRedemption;
  const scheduleLabel = deal ? formatDealVisibleSchedule(deal) : null;
  const { isInFlight } = useStudentVerificationRequest(
    user?.id,
    Boolean(showVerificationWall && isAuthenticated),
  );

  if (isLoading && !deal) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (error || !deal) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Deal not found</Text>
        <Text style={styles.errorBody}>
          {error ?? "This deal may have expired or been removed."}
        </Text>
        {error ? (
          <Button
            label="Try again"
            onPress={() => void refresh()}
            variant="secondary"
          />
        ) : null}
        <Button label="Back to deals" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroWrap}>
        {deal.imageUrl ? (
          <CoverImage uri={deal.imageUrl} />
        ) : (
          <View style={[styles.hero, styles.heroFallback]}>
            <Ticket color={colors.primary} size={40} />
          </View>
        )}
        <View style={styles.heroOverlay} pointerEvents="box-none">
          <DealStatusChip deal={deal} overlay />
          <SaveDealButton
            variant="overlay"
            saved={isSaved}
            disabled={savedLoading}
            onPress={() => void toggleSave(deal.id)}
          />
        </View>
      </View>

      <View style={styles.body}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${deal.brand} brand page`}
          onPress={() => router.push(brandHubPath(deal.brand) as Href)}
          style={styles.brandLink}
        >
          <Text style={styles.brand}>{deal.brand}</Text>
        </Pressable>
        <Text style={styles.title}>{deal.title}</Text>
        {titleIncludesDiscount(deal.title, deal.discount) ? null : (
          <Text style={styles.discount}>{formatDiscountLabel(deal.discount)}</Text>
        )}
        {deal.category ? (
          <View style={styles.metaRow}>
            <Text style={styles.chipMuted}>{deal.category}</Text>
          </View>
        ) : null}
        {fullOfferTerms(deal).map((line) => (
          <Text key={line} style={styles.termsLine}>
            {line}
          </Text>
        ))}
        {defaultOfferNote(deal) ? (
          <Text style={styles.termsNote}>{defaultOfferNote(deal)}</Text>
        ) : null}
        {!isRedundantDealCopy(deal.description, deal.title, deal.discount) ? (
          <Text style={styles.description}>{deal.description}</Text>
        ) : null}
        {scheduleLabel ? (
          <Text style={styles.scheduleLabel}>{scheduleLabel}</Text>
        ) : null}

        {deal.type === "In-Store" &&
        (deal.locationName || deal.locationAddress) ? (
          <LocationRow
            label="Redeem at"
            name={deal.locationName}
            address={deal.locationAddress}
          />
        ) : null}

        {isExpiredDeal(deal) ? (
          <ScheduleWall kind="ended" />
        ) : isComingSoonDeal(deal) ? (
          <ScheduleWall kind="coming_soon" launchAt={deal.startTime} />
        ) : showVerificationWall ? (
          <VerificationWall
            isPending={isInFlight}
            expired={isVerificationExpired}
            onVerify={() => router.push("/profile")}
          />
        ) : !isOfferWindowOpen(deal) ? (
          <ClosedHoursWall
            nextLabel={nextOfferWindowLabel(deal)}
            hours={fullOfferTerms(deal).find((line) => line.includes("–")) ?? null}
          />
        ) : deal.type === "In-Store" ? (
          <InStoreRedemption dealId={deal.id} />
        ) : (
          <OnlineRedemption
            dealId={deal.id}
            storeUrl={deal.storeUrl}
          />
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/contact",
              params: {
                type: "support",
                message: `I'd like to report this deal.\n\nDeal: ${deal.title}\nBrand: ${deal.brand}\nId: ${deal.id}\n\nWhat happened:\n`,
              },
            } as Href)
          }
          style={styles.reportButton}
        >
          <Flag color={colors.onSurfaceVariant} size={16} />
          <Text style={styles.reportLabel}>Report this deal</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function ScheduleWall({
  kind,
  launchAt,
}: {
  kind: "coming_soon" | "ended";
  launchAt?: string | null;
}) {
  if (kind === "ended") {
    return (
      <View style={styles.endedWall}>
        <Text style={styles.endedTitle}>This offer has ended</Text>
        <Text style={styles.endedBody}>
          Redemption is no longer available. You can still browse the details.
        </Text>
      </View>
    );
  }

  const when = formatLaunchDate(launchAt);
  return (
    <View style={styles.wall}>
      <Clock color={colors.onPrimaryContainer} size={22} />
      <Text style={styles.wallTitle}>Coming soon</Text>
      <Text style={styles.wallBody}>
        {when
          ? `This offer launches ${when}. Redemption opens then.`
          : "This offer is not live yet. Redemption opens when it launches."}
      </Text>
    </View>
  );
}

function ClosedHoursWall({
  hours,
  nextLabel,
}: {
  hours: string | null;
  nextLabel: string | null;
}) {
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Clock color={colors.primary} size={18} />
        <Text style={styles.panelTitle}>Outside offer hours</Text>
      </View>
      <Text style={styles.panelBody}>
        {hours
          ? `This offer is available ${hours}.`
          : "This offer is currently outside its valid hours."}
        {nextLabel ? ` ${nextLabel}.` : ""}
      </Text>
    </View>
  );
}

function VerificationWall({
  isPending,
  expired,
  onVerify,
}: {
  isPending: boolean;
  expired: boolean;
  onVerify: () => void;
}) {
  return (
    <View style={styles.wall}>
      <BadgeCheck color={colors.onPrimaryContainer} size={22} />
      <Text style={styles.wallTitle}>
        {expired ? "Verification expired" : "Verification required"}
      </Text>
      <Text style={styles.wallBody}>
        {expired
          ? "Student status is valid for 12 months. Re-verify to reveal online codes and generate in-store tickets."
          : "Verify your student status to reveal online codes and generate in-store tickets. Status is valid for 12 months."}
      </Text>
      <Button
        label={
          isPending
            ? "Verification pending"
            : expired
              ? "Re-verify on Profile"
              : "Go to verification"
        }
        onPress={onVerify}
      />
    </View>
  );
}

function parseRevealCode(data: unknown): string {
  const row = Array.isArray(data) ? data[0] : data;
  if (typeof row === "string") return row.trim();
  if (
    row &&
    typeof row === "object" &&
    "redemption_code" in row &&
    typeof (row as { redemption_code: unknown }).redemption_code === "string"
  ) {
    return (row as { redemption_code: string }).redemption_code.trim();
  }
  return "";
}

function OnlineRedemption({
  dealId,
  storeUrl,
}: {
  dealId: number;
  storeUrl: string | null;
}) {
  const [revealed, setRevealed] = useState(false);
  const [revealedCode, setRevealedCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [logNotice, setLogNotice] = useState<string | null>(null);
  const safeStoreUrl = asHttpUrl(storeUrl);

  const logEvent = useCallback(async (eventType: OnlineCodeEventType) => {
    const { error } = await supabase.rpc("log_online_code_event", {
      target_deal_id: dealId,
      target_event_type: eventType,
    });
    if (error) {
      console.warn("log_online_code_event failed", error);
      setLogNotice("Could not record this action. Your code still works.");
    }
  }, [dealId]);

  const handleReveal = useCallback(async () => {
    setRevealing(true);
    setRevealError(null);
    try {
      const { data, error } = await withTimeout(
        supabase.rpc("reveal_online_deal_code", {
          target_deal_id: dealId,
        }),
        REQUEST_TIMEOUT_MS,
        "Revealing this code is taking too long. Check your connection and try again.",
      );

      if (error) {
        setRevealError(
          toErrorMessage(error, "Could not reveal this code. Try again."),
        );
        return;
      }

      const nextCode = parseRevealCode(data);
      if (!nextCode) {
        setRevealError(
          "This offer does not currently have a valid redemption code.",
        );
        return;
      }

      setRevealedCode(nextCode);
      setRevealed(true);
    } catch (caught) {
      setRevealError(
        toErrorMessage(caught, "Could not reveal this code. Try again."),
      );
    } finally {
      setRevealing(false);
    }
  }, [dealId]);

  const handleCopy = useCallback(async () => {
    if (!revealedCode) return;
    await Clipboard.setStringAsync(revealedCode);
    setCopied(true);
    void logEvent("copy");
    setTimeout(() => setCopied(false), 2000);
  }, [revealedCode, logEvent]);

  const handleStore = useCallback(async () => {
    if (!safeStoreUrl) return;
    void logEvent("click_through");
    await Linking.openURL(safeStoreUrl);
  }, [safeStoreUrl, logEvent]);

  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>Online code</Text>
      {!revealed ? (
        <>
          <Button
            label={revealing ? "Checking offer…" : "Reveal promo code"}
            onPress={() => void handleReveal()}
            loading={revealing}
            disabled={revealing}
          />
          {revealError ? (
            <Text style={styles.errorInline}>{revealError}</Text>
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.codeBox}>
            <Text style={styles.codeText}>{revealedCode}</Text>
          </View>
          <View style={styles.row}>
            <Button
              label={copied ? "Copied" : "Copy code"}
              variant="secondary"
              onPress={() => void handleCopy()}
              style={styles.flexBtn}
            />
            {safeStoreUrl ? (
              <Button
                label="Go to store"
                variant="ghost"
                onPress={() => void handleStore()}
                style={styles.flexBtn}
              />
            ) : null}
          </View>
          {logNotice ? (
            <Text style={styles.errorInline}>{logNotice}</Text>
          ) : null}
        </>
      )}
    </View>
  );
}

function InStoreRedemption({ dealId }: { dealId: number }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [alreadyActive, setAlreadyActive] = useState(false);
  const [alreadyRedeemed, setAlreadyRedeemed] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [ticketWindowMs, setTicketWindowMs] = useState(
    TICKET_DURATION_MINUTES * 60 * 1000,
  );
  const activeRef = useRef(true);

  const generate = useCallback(async () => {
    setIsGenerating(true);
    setError(null);
    setAlreadyRedeemed(false);

    try {
      const { data, error: rpcError } = await withTimeout(
        supabase.rpc("generate_instore_ticket", {
          target_deal_id: dealId,
          ticket_duration_minutes: TICKET_DURATION_MINUTES,
        }),
        REQUEST_TIMEOUT_MS,
        "Generating your ticket is taking too long. Check your connection and try again.",
      );

      if (!activeRef.current) return;

      if (rpcError) {
        setError(toErrorMessage(rpcError, "Could not generate ticket."));
        return;
      }

      const row = (data as InstoreTicketRow[] | null)?.[0];
      if (!row) {
        setError("Unexpected response from server.");
        return;
      }

      setTicketCode(row.ticket_code);
      const expires = new Date(row.expires_at);
      setExpiresAt(expires);
      setAlreadyActive(row.already_active);
      const remainingMs = Math.max(0, expires.getTime() - Date.now());
      const fallbackMs = TICKET_DURATION_MINUTES * 60 * 1000;
      setTicketWindowMs(remainingMs || fallbackMs);
    } catch (caught) {
      if (!activeRef.current) return;
      setError(toErrorMessage(caught, "Could not generate ticket."));
    } finally {
      if (activeRef.current) setIsGenerating(false);
    }
  }, [dealId]);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!expiresAt || alreadyRedeemed) return;

    const tick = () => {
      const left = Math.max(
        0,
        Math.floor((expiresAt.getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(left);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt, alreadyRedeemed]);

  useEffect(() => {
    if (!ticketCode) return;

    const channel = supabase
      .channel(`ticket-${ticketCode}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "student_redemption_tickets",
          filter: `ticket_code=eq.${ticketCode}`,
        },
        (payload) => {
          const next = payload.new as { redeemed_at?: string | null };
          if (next?.redeemed_at) {
            setAlreadyRedeemed(true);
            setSecondsLeft(0);
          }
        },
      )
      .subscribe();

      const pollId = setInterval(() => {
      void (async () => {
        const { data: rows } = await supabase
          .from("student_redemption_tickets")
          .select("redeemed_at")
          .eq("ticket_code", ticketCode)
          .limit(1);
        const data = (Array.isArray(rows) ? rows[0] : rows) as
          | { redeemed_at?: string | null }
          | null
          | undefined;

        if (data?.redeemed_at) {
          setAlreadyRedeemed(true);
          setSecondsLeft(0);
        }
      })();
    }, 3000);

    return () => {
      void supabase.removeChannel(channel);
      clearInterval(pollId);
    };
  }, [ticketCode]);

  const expired = Boolean(ticketCode && !alreadyRedeemed && secondsLeft <= 0);
  const progress = useMemo(() => {
    if (!ticketCode || alreadyRedeemed || !expiresAt) return 0;
    const remainingMs = Math.max(0, expiresAt.getTime() - Date.now());
    const windowMs =
      ticketWindowMs > 0
        ? ticketWindowMs
        : TICKET_DURATION_MINUTES * 60 * 1000;
    return Math.min(1, remainingMs / windowMs);
  }, [ticketCode, alreadyRedeemed, expiresAt, secondsLeft, ticketWindowMs]);

  const qrValue = ticketCode ? `${TICKET_URI_PREFIX}${ticketCode}` : "";

  if (alreadyRedeemed) {
    return (
      <View style={[styles.panel, styles.panelSuccess]}>
        <CheckCircle2 color={colors.onPrimaryContainer} size={22} />
        <Text style={styles.panelSuccessTitle}>Redeemed successfully</Text>
        <Text style={styles.panelBody}>
          The partner has scanned your ticket. Enjoy the deal.
        </Text>
      </View>
    );
  }

  if (!ticketCode) {
    return (
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Store color={colors.primary} size={18} />
          <Text style={styles.panelTitle}>In-store ticket</Text>
        </View>
        <Text style={styles.panelBody}>
          Generate a live QR code to show at the register. Tickets expire in{" "}
          {TICKET_DURATION_MINUTES} minutes.
        </Text>
        {error ? <Text style={styles.errorInline}>{error}</Text> : null}
        <Button
          label="Generate ticket"
          loading={isGenerating}
          onPress={() => void generate()}
        />
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>
        {expired
          ? "Ticket expired"
          : alreadyActive
            ? "Active ticket"
            : "Live ticket"}
      </Text>

      <View style={styles.qrWrap}>
        <QRCode
          value={qrValue}
          size={180}
          color={expired ? colors.outline : colors.primary}
          backgroundColor={colors.white}
          ecl="H"
        />
      </View>

      <Text style={styles.ticketCode}>{ticketCode}</Text>

      {!expired ? (
        <>
          <Text style={styles.countdown}>
            {Math.floor(secondsLeft / 60)}:
            {String(secondsLeft % 60).padStart(2, "0")} remaining
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${progress * 100}%` }]}
            />
          </View>
        </>
      ) : (
        <Button
          label="Generate new ticket"
          onPress={() => {
            setTicketCode(null);
            setExpiresAt(null);
            void generate();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  heroWrap: {
    position: "relative",
  },
  hero: {
    width: "100%",
    aspectRatio: mediaAspectRatio,
    backgroundColor: colors.surfaceContainer,
  },
  heroOverlay: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  brandLink: {
    alignSelf: "flex-start",
  },
  heroFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  reportButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    alignSelf: "flex-start",
    paddingVertical: spacing.sm,
  },
  reportLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onSurfaceVariant,
  },
  brand: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.6,
    color: colors.onBackground,
  },
  discount: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.primary,
  },
  metaRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  chipMuted: {
    overflow: "hidden",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    fontSize: 12,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
    backgroundColor: colors.surfaceContainer,
  },
  termsLine: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    color: colors.onSurface,
  },
  termsNote: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.onSurfaceVariant,
  },
  scheduleLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
  wall: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryContainer,
  },
  wallTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  wallBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onPrimaryContainer,
  },
  endedWall: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceContainer,
  },
  endedTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onBackground,
  },
  endedBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  panel: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
    backgroundColor: colors.surfaceContainerLowest,
  },
  panelSuccess: {
    borderColor: colors.primaryContainer,
    backgroundColor: colors.primaryContainer,
  },
  panelSuccessTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.onBackground,
  },
  panelBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  codeBox: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceContainer,
    alignItems: "center",
  },
  codeText: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.primary,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  qrWrap: {
    alignSelf: "center",
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
  },
  ticketCode: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.onBackground,
  },
  countdown: {
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceContainer,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.primary,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.onBackground,
  },
  errorBody: {
    fontSize: 14,
    textAlign: "center",
    color: colors.onSurfaceVariant,
  },
  errorInline: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
  },
});
