import { useLocalSearchParams, useRouter } from "expo-router";
import { BadgeCheck, Globe } from "lucide-react-native";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import {
  DetailBody,
  DetailCard,
  DetailHeading,
  DetailScreen,
  FactLine,
  MetaPill,
  StepLine,
} from "@/components/DetailLayout";
import { PerkLogo } from "@/components/PerkLogo";
import {
  formatVerifiedOn,
  officialHttpsUrl,
  perkDisclaimer,
} from "@/lib/studentPerks";
import { useStudentPerk } from "@/lib/useStudentPerks";
import { colors, spacing } from "@/theme";

function offerHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default function PerkDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const perkId = Array.isArray(id) ? id[0] : id;
  const { perk, isLoading, error, refresh } = useStudentPerk(perkId);
  const [linkError, setLinkError] = useState<string | null>(null);

  const revealedAfterLoad = useRef(false);
  if (isLoading && !perk) revealedAfterLoad.current = true;

  if (isLoading && !perk) {
    return (
      <DetailScreen>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </DetailScreen>
    );
  }

  if (!perk) {
    return (
      <DetailScreen enter={revealedAfterLoad.current}>
        <View style={styles.centered}>
          <Text style={styles.errorTitle}>Perk unavailable</Text>
          <Text style={styles.errorBody}>
            {error ?? "This perk may have been removed."}
          </Text>
          {error ? (
            <Button
              label="Try again"
              onPress={() => void refresh()}
              variant="secondary"
            />
          ) : null}
          <Button label="Back" onPress={() => router.back()} />
        </View>
      </DetailScreen>
    );
  }

  const verified = formatVerifiedOn(perk.lastVerifiedOn);
  const offerUrl = officialHttpsUrl(perk.officialUrl);
  const host = offerUrl ? offerHost(offerUrl) : "";
  const showCategory =
    Boolean(perk.category) &&
    perk.category?.trim().toLowerCase() !== "other";
  const openOffer = () => {
    if (!offerUrl) {
      setLinkError("This offer link is not available.");
      return;
    }
    void Linking.openURL(offerUrl).catch(() => {
      setLinkError("Couldn't open the provider's site.");
    });
  };

  return (
    <DetailScreen enter={revealedAfterLoad.current}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + spacing.xxl,
        }}
        showsVerticalScrollIndicator={false}
      >
        <DetailBody>
          <DetailCard>
            <View style={styles.identity}>
              <PerkLogo
                providerName={perk.providerName}
                logoUrl={perk.logoUrl}
                size={64}
              />
              <View style={styles.identityText}>
                <Text style={styles.kicker}>Global student perk</Text>
                <Text style={styles.title}>{perk.providerName}</Text>
              </View>
            </View>
            {showCategory && perk.category ? (
              <MetaPill label={perk.category} />
            ) : null}
            <Text style={styles.summary}>{perk.summary}</Text>
          </DetailCard>

          {perk.availability || verified ? (
            <DetailCard flush>
              {perk.availability ? (
                <FactLine
                  divided={Boolean(verified)}
                  icon={<Globe color={colors.primary} size={18} />}
                  label="Available"
                  value={perk.availability}
                />
              ) : null}
              {verified ? (
                <FactLine
                  icon={<BadgeCheck color={colors.primary} size={18} />}
                  label="Last verified"
                  value={verified}
                />
              ) : null}
            </DetailCard>
          ) : null}

          {perk.eligibility ? (
            <DetailCard>
              <DetailHeading>Who can claim it</DetailHeading>
              <Text style={styles.body}>{perk.eligibility}</Text>
            </DetailCard>
          ) : null}

          {perk.claimSteps.length > 0 ? (
            <DetailCard>
              <DetailHeading>How to claim it</DetailHeading>
              <View style={styles.steps}>
                {perk.claimSteps.map((step, index) => (
                  <StepLine
                    key={`${index}-${step}`}
                    index={index + 1}
                    text={step}
                  />
                ))}
              </View>
            </DetailCard>
          ) : null}

          <DetailCard tint="muted">
            <Text style={styles.note}>
              {perkDisclaimer(perk.providerName)}
              {"\n"}
              UniDeals does not check your eligibility or issue this offer. The
              provider's site and terms apply.
            </Text>
          </DetailCard>

          {linkError ? <Text style={styles.error}>{linkError}</Text> : null}
          <Button
            label="Get this perk"
            disabled={!offerUrl}
            onPress={openOffer}
          />
          {host && offerUrl ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Opens ${host}`}
              onPress={openOffer}
              style={styles.hostLink}
            >
              <Text style={styles.host}>Opens {host}</Text>
            </Pressable>
          ) : null}
        </DetailBody>
      </ScrollView>
    </DetailScreen>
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
    padding: spacing.lg,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.primary,
  },
  title: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.onBackground,
  },
  summary: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.onBackground,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
  },
  steps: {
    gap: spacing.md,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  error: {
    color: colors.error,
    fontSize: 14,
    fontWeight: "600",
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
  hostLink: {
    alignSelf: "stretch",
  },
  host: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: colors.onSurfaceVariant,
  },
});
