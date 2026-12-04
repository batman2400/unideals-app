import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import {
  BadgeCheck,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flag,
  Info,
  Store,
  Tag,
  Ticket,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import {
  DetailBody,
  DetailCard,
  DetailHeading,
  DetailScreen,
  HeroFrame,
  IconWell,
  MetaPill,
} from "@/components/DetailLayout";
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
  withoutTrailingDiscount,
} from "@/lib/dealForm";
import { supabase, toErrorMessage } from "@/lib/supabase";
import { useDeal } from "@/lib/useDeals";
import { usePartnerBrand } from "@/lib/usePartnerBrand";
import { useSavedDeals } from "@/lib/useSavedDeals";
import { useStudentVerificationRequest } from "@/lib/useVerificationRequest";
import { REQUEST_TIMEOUT_MS, withTimeout } from "@/lib/withTimeout";
import { colors, radius, spacing } from "@/theme";
import {
  TICKET_URI_PREFIX,
  type InstoreTicketRow,
  type OnlineCodeEventType,
} from "@/types/database";

const TICKET_DURATION_MINUTES = 10;

function splitSchedule(
  label: string | null,
): { label: string; value: string }[] {
  if (!label) return [];
  return label.split(" · ").flatMap((part) => {
    const trimmed = part.trim();
    if (!trimmed) return [];
    const match = /^(Starts|Ends)\s+(.+)$/.exec(trimmed);
    if (!match?.[1] || !match[2]) {
      return [{ label: "Schedule", value: trimmed }];
    }
    return [{ label: match[1], value: match[2] }];
  });
}

function paragraphs(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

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

  const revealedAfterLoad = useRef(false);
  if (isLoading && !deal) revealedAfterLoad.current = true;

  if (isLoading && !deal) {
    return (
      <DetailScreen>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </DetailScreen>
    );
  }

  if (error || !deal) {
    return (
      <DetailScreen enter={revealedAfterLoad.current}>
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
      </DetailScreen>
    );
  }

  const offerLabel = formatDiscountLabel(deal.discount);
  const storyTitle = withoutTrailingDiscount(deal.title, deal.discount);
  const headline = offerLabel || storyTitle || deal.title;
  const subhead =
    offerLabel &&
    storyTitle &&
    !isRedundantDealCopy(storyTitle, offerLabel, deal.brand)
      ? storyTitle
      : null;
  const about = isRedundantDealCopy(
    deal.description,
    deal.title,
    deal.discount,
    storyTitle,
    offerLabel,
  )
    ? []
    : paragraphs(deal.description);
  const termLines = fullOfferTerms(deal);
  const note = defaultOfferNote(deal);
  const scheduleFacts = splitSchedule(scheduleLabel);
  const showFacts =
    termLines.length > 0 || Boolean(note) || scheduleFacts.length > 0;

  return (
    <DetailScreen enter={revealedAfterLoad.current}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + spacing.xxl,
          gap: spacing.md,
        }}
        showsVerticalScrollIndicator={false}
      >
        <HeroFrame>
          <CoverImage uri={deal.imageUrl}>
            {!deal.imageUrl ? (
              <View style={styles.heroFallback}>
                <Ticket color={colors.primary} size={40} />
              </View>
            ) : null}
            <View style={styles.heroOverlay} pointerEvents="box-none">
              <SaveDealButton
                variant="overlay"
                saved={isSaved}
                disabled={savedLoading}
                onPress={() => void toggleSave(deal.id)}
              />
            </View>
          </CoverImage>
          <View style={styles.heroFooter}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${deal.brand} brand page`}
              onPress={() => router.push(brandHubPath(deal.brand) as Href)}
              style={styles.brandLink}
            >
              <Text style={styles.brand} numberOfLines={1}>
                {deal.brand}
              </Text>
              <ChevronRight color={colors.onSurfaceVariant} size={14} />
            </Pressable>
            <Text
              style={[
                styles.headline,
                !offerLabel && styles.headlineNeutral,
                offerLabel.length > 24 && styles.headlineLong,
              ]}
            >
              {headline}
            </Text>
            {subhead ? <Text style={styles.subhead}>{subhead}</Text> : null}
            <View style={styles.pillWrap}>
              <DealStatusChip deal={deal} />
              {deal.category ? <MetaPill label={deal.category} /> : null}
            </View>
          </View>
        </HeroFrame>

        <DetailBody>
          {about.length > 0 ? (
            <DetailCard>
              <DetailHeading>About this offer</DetailHeading>
              {about.map((paragraph, index) => (
                <Text key={`${index}-${paragraph}`} style={styles.aboutBody}>
                  {paragraph}
                </Text>
              ))}
            </DetailCard>
          ) : null}

          {showFacts ? (
            <DetailCard>
              <DetailHeading>Good to know</DetailHeading>
              {termLines.map((line) => (
                <TermRow
                  key={line}
                  icon={<Check color={colors.primary} size={16} />}
                  text={line}
                />
              ))}
              {note ? (
                <TermRow
                  icon={<Info color={colors.primary} size={16} />}
                  text={note}
                />
              ) : null}
              {scheduleFacts.map((fact) => (
                <TermRow
                  key={`${fact.label}-${fact.value}`}
                  icon={<Calendar color={colors.primary} size={16} />}
                  text={
                    fact.label === "Schedule"
                      ? fact.value
                      : `${fact.label} ${fact.value}`
                  }
                />
              ))}
            </DetailCard>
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
              hours={
                termLines.find((line) => line.includes("–")) ?? null
              }
            />
          ) : deal.type === "In-Store" ? (
            <InStoreRedemption dealId={deal.id} />
          ) : (
            <OnlineRedemption dealId={deal.id} storeUrl={deal.storeUrl} />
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
        </DetailBody>
      </ScrollView>
    </DetailScreen>
  );
}

function TermRow({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <View style={styles.termRow}>
      <IconWell>{icon}</IconWell>
      <Text style={styles.termText}>{text}</Text>
    </View>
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
        <IconWell>
          <Clock color={colors.onSurface} size={18} />
        </IconWell>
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
      <IconWell tone="plain">
        <Clock color={colors.onPrimaryContainer} size={18} />
      </IconWell>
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
        <IconWell>
          <Clock color={colors.primary} size={18} />
        </IconWell>
        <Text style={[styles.panelTitle, styles.panelTitleFill]}>
          Outside offer hours
        </Text>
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
      <IconWell tone="plain">
        <BadgeCheck color={colors.onPrimaryContainer} size={18} />
      </IconWell>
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
  const activeRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safeStoreUrl = asHttpUrl(storeUrl);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const logEvent = useCallback(async (eventType: OnlineCodeEventType) => {
    const { error } = await supabase.rpc("log_online_code_event", {
      target_deal_id: dealId,
      target_event_type: eventType,
    });
    if (error) {
      console.warn("log_online_code_event failed", error);
      if (activeRef.current) {
        setLogNotice("Could not record this action. Your code still works.");
      }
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
      if (!activeRef.current) return;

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
      if (!activeRef.current) return;
      setRevealError(
        toErrorMessage(caught, "Could not reveal this code. Try again."),
      );
    } finally {
      if (activeRef.current) setRevealing(false);
    }
  }, [dealId]);

  const handleCopy = useCallback(async () => {
    if (!revealedCode) return;
    await Clipboard.setStringAsync(revealedCode);
    if (!activeRef.current) return;
    setCopied(true);
    void logEvent("copy");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      if (activeRef.current) setCopied(false);
    }, 2000);
  }, [revealedCode, logEvent]);

  const handleStore = useCallback(async () => {
    if (!safeStoreUrl) return;
    void logEvent("click_through");
    await Linking.openURL(safeStoreUrl).catch(() => {});
  }, [safeStoreUrl, logEvent]);

  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <IconWell>
          <Tag color={colors.primary} size={18} />
        </IconWell>
        <Text style={[styles.panelTitle, styles.panelTitleFill]}>
          Online code
        </Text>
      </View>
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

  const expired = Boolean(ticketCode && !alreadyRedeemed && secondsLeft <= 0);

  useEffect(() => {
    if (!ticketCode || alreadyRedeemed || expired) return;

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
          if (!activeRef.current) return;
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
        if (!activeRef.current) return;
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
  }, [ticketCode, alreadyRedeemed, expired]);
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
        <View style={styles.panelHeader}>
          <IconWell tone="plain">
            <CheckCircle2 color={colors.onPrimaryContainer} size={18} />
          </IconWell>
          <Text style={[styles.panelSuccessTitle, styles.panelTitleFill]}>
            Redeemed successfully
          </Text>
        </View>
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
          <IconWell>
            <Store color={colors.primary} size={18} />
          </IconWell>
          <Text style={[styles.panelTitle, styles.panelTitleFill]}>
            In-store ticket
          </Text>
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
      <View style={styles.panelHeader}>
        <IconWell>
          <Ticket color={colors.primary} size={18} />
        </IconWell>
        <Text style={[styles.panelTitle, styles.panelTitleFill]}>
          {expired
            ? "Ticket expired"
            : alreadyActive
              ? "Active ticket"
              : "Live ticket"}
        </Text>
      </View>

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
      <Text style={styles.ticketHint}>Show this code at the register.</Text>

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
  scroll: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },
  heroOverlay: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "flex-end",
  },
  heroFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
  },
  heroFooter: {
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surfaceContainerLowest,
  },
  brandLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 2,
    maxWidth: "100%",
  },
  brand: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  headline: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "800",
    letterSpacing: -0.7,
    color: colors.primary,
  },
  headlineLong: {
    fontSize: 22,
    lineHeight: 28,
  },
  headlineNeutral: {
    color: colors.onBackground,
  },
  subhead: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: colors.onBackground,
  },
  pillWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  aboutBody: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
  },
  termRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  termText: {
    flex: 1,
    paddingTop: 7,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    color: colors.onSurface,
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
  wall: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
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
    borderRadius: radius.xl,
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
    borderRadius: radius.xl,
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
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: colors.onBackground,
  },
  panelTitleFill: {
    flex: 1,
  },
  panelBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  codeBox: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryContainer,
    alignItems: "center",
  },
  codeText: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.onPrimaryFixed,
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
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
  },
  ticketCode: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 2,
    color: colors.onBackground,
  },
  ticketHint: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  countdown: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.3,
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
