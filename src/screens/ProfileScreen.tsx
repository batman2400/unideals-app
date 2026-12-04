import type { ScrollViewInstance } from "react-native";
import { Image } from "expo-image";
import { useIsFocused, useRouter, type Href } from "expo-router";
import {
  BadgeCheck,
  Bookmark,
  CircleHelp,
  FileText,
  LogOut,
  Mail,
  Pencil,
  Shield,
  ShieldQuestion,
  Store,
} from "lucide-react-native";
import { useCallback, useRef, useState, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassBackdrop, GLOW_TOP_SOLID } from "@/components/GlassBackdrop";
import { PressableScale } from "@/components/PressableScale";
import { useKeyboardScroll } from "@/components/KeyboardForm";
import { SettingsGroup } from "@/components/SettingsGroup";
import { StudentIdCard } from "@/components/StudentIdCard";
import { VerificationPanel } from "@/components/VerificationPanel";
import { useAuth } from "@/context/AuthContext";
import { useTabBarScreenInset } from "@/context/TabBarMotionContext";
import { showDialog } from "@/lib/appDialog";
import { useTabEnterStyle } from "@/lib/useTabEnterStyle";
import { tabBarListBottomPadding } from "@/lib/tabBar";
import { motion } from "@/theme/motion";
import {
  applicationSubtitle,
  useBrandApplication,
} from "@/lib/useBrandApplication";
import { usePartnerBrand } from "@/lib/usePartnerBrand";
import { formatVerificationExpiry } from "@/lib/studentVerification";
import { useStudentVerificationRequest } from "@/lib/useVerificationRequest";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";
import type { UserRole } from "@/types/database";

const ROLE_LABEL: Record<UserRole, string> = {
  student: "Verified Student",
  partner: "Verified Brand",
  admin: "Verified Admin",
};

export interface ProfileScreenProps {
  /**
   * Optional content rendered after the identity block and before Account.
   * When omitted, the student ID card + VerificationPanel are shown.
   * Partner/Admin pass their Open Portal card here instead.
   */
  extraSections?: ReactNode;
}

export function ProfileScreen({ extraSections }: ProfileScreenProps) {
  const {
    user,
    role,
    isVerified,
    verifiedAt,
    isVerificationExpired,
    isVerificationExpiringSoon,
    metadata,
    signOut,
    refreshRole,
  } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardInset = useKeyboardScroll(scrollRef, isFocused);
  // Settings is a short page. Keep the pill pinned so Sign out can always
  // scroll clear of it, on a small phone and with the student pass expanded.
  const tabInset = useTabBarScreenInset(insets.bottom, keyboardInset > 0, true);
  const enterStyle = useTabEnterStyle();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [verificationFormOpen, setVerificationFormOpen] = useState(false);
  const showBecomePartner = role === "student" && !isVerified;
  const brandApplication = useBrandApplication(
    showBecomePartner ? user?.id : null,
  );
  const partnerBrand = usePartnerBrand(role === "partner" ? user?.id : null);

  const isTrusted = isVerified || role === "partner" || role === "admin";
  const fullName =
    metadata.full_name?.trim() || metadata.name?.trim() || "Uni Deals member";
  const avatarUrl = metadata.avatar_url || metadata.picture;
  const isSchoolStudent = metadata.student_type === "school";
  const showDefaultStudentSections = extraSections === undefined;
  const showVerification =
    showDefaultStudentSections &&
    role === "student" &&
    (!isVerified || isVerificationExpiringSoon);

  const { request, error: verificationError, refresh: refreshVerification, isInFlight } =
    useStudentVerificationRequest(user?.id, showVerification);

  const expiresAtLabel = formatVerificationExpiry(verifiedAt);
  const passStatus = isVerified
    ? "verified"
    : isInFlight
      ? "pending"
      : isVerificationExpired
        ? "expired"
        : "unverified";

  const handleVerificationChange = useCallback(() => {
    void refreshVerification();
    refreshRole();
  }, [refreshRole, refreshVerification]);

  const handleSignOut = useCallback(() => {
    showDialog("Sign out", "You will need to sign in again to see your deals.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => {
          setIsSigningOut(true);
          void signOut().then((result) => {
            setIsSigningOut(false);
            if (result.error) {
              showDialog("Could not sign out", result.error);
            }
          });
        },
      },
    ]);
  }, [signOut]);

  return (
    <Animated.View
      style={[styles.screen, { overflow: "hidden" }, tabInset, enterStyle]}
    >
    <GlassBackdrop topOffset={insets.top} />
    <View style={[styles.statusCover, { height: insets.top }]} />
    <ScrollView
      ref={scrollRef}
      style={styles.root}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[
        styles.content,
        { paddingTop: spacing.sm },
        {
          paddingBottom:
            keyboardInset > 0
              ? keyboardInset + spacing.lg
              : tabBarListBottomPadding(insets.bottom),
        },
      ]}
    >
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          Settings
        </Text>
      </View>

      {showDefaultStudentSections ? (
        <StudentIdCard
          fullName={fullName}
          avatarUrl={avatarUrl}
          institution={metadata.institution}
          isSchoolStudent={isSchoolStudent}
          grade={metadata.grade}
          batch={metadata.batch}
          department={metadata.department}
          status={passStatus}
          expiresAtLabel={expiresAtLabel}
          onUnverifiedPress={
            showVerification ? () => setVerificationFormOpen(true) : undefined
          }
        />
      ) : role === "partner" ? (
        <View style={styles.identityRow}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Brand profile"
            onPress={() => router.push("/partner/brand" as Href)}
            scaleTo={motion.pressScale.icon}
            style={styles.brandLogoButton}
          >
            {partnerBrand.logoUrl ? (
              <Image
                source={{ uri: partnerBrand.logoUrl }}
                style={styles.brandLogo}
                contentFit="contain"
              />
            ) : (
              <View style={[styles.brandLogo, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>
                  {(partnerBrand.brandName || fullName).charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
          </PressableScale>

          <View style={styles.identityText}>
            <Text style={styles.name} numberOfLines={2}>
              {partnerBrand.brandName?.trim() || fullName}
            </Text>
            {isTrusted ? (
              <View style={[styles.statusPill, styles.statusPillVerified]}>
                <BadgeCheck color={colors.primary} size={13} />
                <Text style={styles.statusPillVerifiedText}>
                  {ROLE_LABEL.partner}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : (
        <View style={styles.identityRow}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => router.push("/edit-profile" as Href)}
            scaleTo={motion.pressScale.icon}
            style={styles.avatarButton}
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitial}>
                  {fullName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.editBadge}>
              <Pencil color={colors.primary} size={12} />
            </View>
          </PressableScale>

          <View style={styles.identityText}>
            <Text style={styles.name} numberOfLines={1}>
              {fullName}
            </Text>
            <View style={styles.emailRow}>
              <Mail color={colors.onSurfaceVariant} size={13} />
              <Text style={styles.email} numberOfLines={1}>
                {user?.email ?? "—"}
              </Text>
            </View>

            {isTrusted ? (
              <View style={[styles.statusPill, styles.statusPillVerified]}>
                <BadgeCheck color={colors.primary} size={13} />
                <Text style={styles.statusPillVerifiedText}>
                  {role ? ROLE_LABEL[role] : "Verified"}
                </Text>
              </View>
            ) : (
              <View style={[styles.statusPill, styles.statusPillPending]}>
                <ShieldQuestion color={colors.warning} size={13} />
                <Text style={styles.statusPillPendingText}>Unverified</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {showDefaultStudentSections ? (
        showVerification ? (
          <>
            {verificationError ? (
              <View style={styles.verifyError}>
                <Text style={styles.verifyErrorText}>{verificationError}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshVerification()}
                  style={styles.verifyRetry}
                >
                  <Text style={styles.verifyRetryLabel}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            <VerificationPanel
              isSchoolStudent={isSchoolStudent}
              requestStatus={request?.status ?? null}
              rejectReason={request?.rejectReason ?? null}
              formOpen={verificationFormOpen}
              onFormOpenChange={setVerificationFormOpen}
              onRequestChange={handleVerificationChange}
              renewal={isVerificationExpired || isVerificationExpiringSoon}
              expiresOn={isVerificationExpired ? null : expiresAtLabel}
            />
          </>
        ) : null
      ) : (
        extraSections
      )}

      <SettingsGroup
        title="Account"
        rows={[
          {
            key: "edit-profile",
            label: "Edit profile",
            icon: <Pencil color={colors.primary} size={18} />,
            onPress: () => router.push("/edit-profile" as Href),
          },
          ...(role === "student"
            ? [
                {
                  key: "saved",
                  label: "Saved deals",
                  icon: <Bookmark color={colors.primary} size={18} />,
                  onPress: () => router.push("/saved" as Href),
                },
              ]
            : []),
          ...(showBecomePartner
            ? [
                {
                  key: "become-partner",
                  label: "Become a partner",
                  subtitle: applicationSubtitle(
                    brandApplication.application,
                    brandApplication.isLoading,
                  ),
                  icon: <Store color={colors.primary} size={18} />,
                  onPress: () => router.push("/become-partner" as Href),
                },
              ]
            : []),
          ...(role === "partner"
            ? [
                {
                  key: "brand-profile",
                  label: "Brand profile",
                  subtitle: "Name, logo, and public details",
                  icon: <Store color={colors.primary} size={18} />,
                  onPress: () => router.push("/partner/brand" as Href),
                },
              ]
            : []),
        ]}
      />

      <SettingsGroup
        title="Support"
        rows={[
          {
            key: "help",
            label: "Help",
            icon: <CircleHelp color={colors.primary} size={18} />,
            onPress: () => router.push("/help" as Href),
          },
          {
            key: "contact",
            label: "Contact",
            icon: <Mail color={colors.primary} size={18} />,
            onPress: () => router.push("/contact" as Href),
          },
          {
            key: "terms",
            label: "Terms of Service",
            icon: <FileText color={colors.primary} size={18} />,
            onPress: () => router.push("/terms" as Href),
          },
          {
            key: "privacy",
            label: "Privacy Policy",
            icon: <Shield color={colors.primary} size={18} />,
            onPress: () => router.push("/privacy" as Href),
          },
        ]}
      />

      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        disabled={isSigningOut}
        onPress={handleSignOut}
        scaleTo={motion.pressScale.button}
        style={[styles.signOut, isSigningOut && styles.signOutDisabled]}
      >
        <LogOut color={colors.error} size={18} />
        <Text style={styles.signOutLabel}>
          {isSigningOut ? "Signing out…" : "Sign out"}
        </Text>
      </PressableScale>
    </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  statusCover: {
    backgroundColor: GLOW_TOP_SOLID,
    zIndex: 1,
  },
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    minHeight: MIN_TAP_TARGET,
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: colors.onBackground,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  avatarButton: {
    width: 64,
    height: 64,
  },
  brandLogoButton: {
    width: 76,
    height: 76,
  },
  brandLogo: {
    width: 76,
    height: 76,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  editBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceContainer,
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryContainer,
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  identityText: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.onBackground,
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  email: {
    flex: 1,
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  statusPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  statusPillVerified: {
    backgroundColor: colors.primaryContainer,
  },
  statusPillVerifiedText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.primary,
  },
  statusPillPending: {
    backgroundColor: colors.surfaceContainerHigh,
  },
  statusPillPendingText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
  },
  verifyError: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.errorContainer,
  },
  verifyErrorText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.onErrorContainer,
  },
  verifyRetry: {
    alignSelf: "flex-start",
    minHeight: MIN_TAP_TARGET,
    justifyContent: "center",
  },
  verifyRetryLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onErrorContainer,
  },
  signOut: {
    minHeight: MIN_TAP_TARGET,
    marginTop: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.surfaceVariant,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  signOutDisabled: {
    opacity: 0.6,
  },
  signOutLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.error,
  },
});
