import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { showDialog } from "@/lib/appDialog";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { KeyboardFormScroll } from "@/components/KeyboardForm";
import { DateTimeField } from "@/components/DateTimeField";
import { FormField } from "@/components/FormField";
import {
  ImagePickerField,
  type PickedImage,
} from "@/components/ImagePickerField";
import { LocationField } from "@/components/LocationField";
import { Select } from "@/components/Select";
import { useAuth } from "@/context/AuthContext";
import { OfferStructureFields, offerTypeChange } from "@/components/OfferStructureFields";
import {
  DEAL_CATEGORY_OPTIONS,
  DEAL_TYPE_OPTIONS,
  emptyOfferDraft,
  generateRedemptionCode,
  OFFER_TYPE_OPTIONS,
  offerColumnPayload,
  validateOfferDraft,
  validateSchedule,
  type DealCategory,
  type OfferDraft,
} from "@/lib/dealForm";
import { uploadDealImage } from "@/lib/dealImageUpload";
import { asHttpUrl } from "@/lib/httpUrl";
import { validateLocation } from "@/lib/maps";
import { supabase, toErrorMessage } from "@/lib/supabase";
import {
  REQUEST_TIMEOUT_MS,
  SAVE_TIMEOUT_MS,
  tookTooLongMessage,
  withTimeout,
} from "@/lib/withTimeout";
import {
  PARTNER_BRAND_REQUIRED_MESSAGE,
  usePartnerBrand,
} from "@/lib/usePartnerBrand";
import { useUnsavedChangesGuard } from "@/lib/useUnsavedChangesGuard";
import { colors, spacing } from "@/theme";
import type { DealOfferType, DealType } from "@/types/database";

function errorCode(caught: unknown): string | null {
  if (!caught || typeof caught !== "object" || !("code" in caught)) return null;
  const code = (caught as { code?: unknown }).code;
  return code == null || code === "" ? null : String(code);
}

/** True when this partner already has a row for the code we just tried to insert. */
async function ownDealExists(
  partnerId: string,
  redemptionCode: string,
): Promise<boolean> {
  try {
    const { data, error } = await withTimeout(
      supabase
        .from("deals")
        .select("id")
        .eq("partner_id", partnerId)
        .eq("redemption_code", redemptionCode)
        .limit(1),
      REQUEST_TIMEOUT_MS,
      "Could not confirm the deal.",
    );
    if (error) return false;
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

export default function CreateDealScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const inFlightRef = useRef(false);
  const publishedRef = useRef(false);
  const pendingCodeRef = useRef<string | null>(null);

  const {
    brandId,
    brandName,
    isLoading: brandLoading,
    error: brandError,
  } = usePartnerBrand(user?.id);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<DealCategory>("Fashion");
  const [dealType, setDealType] = useState<DealType>("Online");
  const [offer, setOffer] = useState<OfferDraft>(emptyOfferDraft);
  const [startAt, setStartAt] = useState<Date | null>(null);
  const [endAt, setEndAt] = useState<Date | null>(null);
  const [showStartDate, setShowStartDate] = useState(false);
  const [showEndDate, setShowEndDate] = useState(false);
  const [storeUrl, setStoreUrl] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locationAddress, setLocationAddress] = useState("");
  const [image, setImage] = useState<PickedImage | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState("");
  const [published, setPublished] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const offerPayload = useMemo(() => offerColumnPayload(offer), [offer]);
  const offerPreview = offerPayload.discount;

  const isDirty = useMemo(
    () =>
      Boolean(
        title.trim() ||
          description.trim() ||
          offer.offerValue.trim() ||
          offer.minSpend.trim() ||
          offer.saleExtraPercent.trim() ||
          offer.offpeakEnabled ||
          storeUrl.trim() ||
          locationName.trim() ||
          locationAddress.trim() ||
          startAt ||
          endAt ||
          image ||
          dealType !== "Online" ||
          offer.offerType !== "percentage_off" ||
          category !== "Fashion" ||
          showStartDate ||
          showEndDate,
      ),
    [
      title,
      description,
      offer,
      storeUrl,
      locationName,
      locationAddress,
      startAt,
      endAt,
      image,
      dealType,
      category,
      showStartDate,
      showEndDate,
    ],
  );
  const allowLeave = useUnsavedChangesGuard(isDirty);

  const handleOfferTypeChange = useCallback((next: DealOfferType) => {
    setOffer((current) => offerTypeChange(current, next));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (inFlightRef.current || publishedRef.current) return;

    setError(null);

    if (!user) {
      setError("You must be signed in to create a deal.");
      return;
    }
    if (brandLoading) {
      setError("Please wait while we verify your partner brand.");
      return;
    }
    if (!brandId || !brandName) {
      setError(brandError ?? PARTNER_BRAND_REQUIRED_MESSAGE);
      return;
    }
    if (!title.trim()) {
      setError("Deal title is required.");
      return;
    }
    const offerError = validateOfferDraft(offer);
    if (offerError) {
      setError(offerError);
      return;
    }
    if (!image) {
      setError("Please upload a deal image.");
      return;
    }

    let storeUrlValue: string | null = null;
    if (dealType === "Online" && storeUrl.trim()) {
      storeUrlValue = asHttpUrl(storeUrl);
      if (!storeUrlValue) {
        setError("Store URL must be a valid http or https link.");
        return;
      }
    }

    const isInStore = dealType === "In-Store";
    const locationError = isInStore
      ? validateLocation(
          { name: locationName, address: locationAddress },
          { required: true, subject: "Store" },
        )
      : null;
    if (locationError) {
      setError(locationError);
      return;
    }

    const scheduleError = validateSchedule(startAt, endAt, {
      requireFutureEnd: true,
    });
    if (scheduleError) {
      setError(scheduleError);
      return;
    }

    const startIso = (startAt ?? new Date()).toISOString();
    const endIso = endAt ? endAt.toISOString() : null;

    const redemptionCode = pendingCodeRef.current ?? generateRedemptionCode();
    pendingCodeRef.current = redemptionCode;
    const scheduledForLater = !!startAt && startAt.getTime() > Date.now();

    const markPublished = () => {
      publishedRef.current = true;
      pendingCodeRef.current = null;
      setPublished(true);
      setTitle("");
      setDescription("");
      setCategory("Fashion");
      setDealType("Online");
      setOffer(emptyOfferDraft());
      setStartAt(null);
      setEndAt(null);
      setShowStartDate(false);
      setShowEndDate(false);
      setStoreUrl("");
      setLocationName("");
      setLocationAddress("");
      setImage(null);
      setError(null);
      allowLeave();
      showDialog(
        "Deal published",
        scheduledForLater
          ? "Students will see it as Coming Soon until the start date."
          : "It's now visible to students.",
        [{ text: "OK", onPress: () => router.back() }],
      );
    };

    inFlightRef.current = true;
    setIsSubmitting(true);

    let insertStarted = false;
    try {
      setSubmitStage("Uploading image…");
      const { publicUrl } = await uploadDealImage({
        uri: image.uri,
        userId: user.id,
        brandName,
        mimeType: image.mimeType,
        fileSize: image.fileSize,
      });

      const payload = {
        title: title.trim(),
        brand: brandName,
        brand_id: brandId,
        discount: offerPayload.discount,
        min_spend: offerPayload.min_spend,
        sale_extra_percent: offerPayload.sale_extra_percent,
        freebie_kind: offerPayload.freebie_kind,
        offpeak_days: offerPayload.offpeak_days,
        offpeak_start: offerPayload.offpeak_start,
        offpeak_end: offerPayload.offpeak_end,
        type: dealType,
        category,
        image_url: publicUrl,
        description:
          description.trim() || `${title.trim()} student offer.`,
        redemption_code: redemptionCode,
        partner_id: user.id,
        status: "approved",
        store_url: storeUrlValue,
        location_name: isInStore ? locationName.trim() : null,
        location_address: isInStore ? locationAddress.trim() : null,
        start_time: startIso,
        end_time: endIso,
        show_start_date: showStartDate,
        show_end_date: showEndDate,
      };

      insertStarted = true;
      setSubmitStage("Saving deal…");
      const { error: insertError } = await withTimeout(
        supabase.from("deals").insert([payload]),
        SAVE_TIMEOUT_MS,
        tookTooLongMessage(
          "Saving the deal",
          "the deal may already have been saved.",
        ),
      );

      if (insertError) throw insertError;

      markPublished();
    } catch (caught) {
      if (insertStarted && (await ownDealExists(user.id, redemptionCode))) {
        markPublished();
        return;
      }

      const code = errorCode(caught);
      const message = toErrorMessage(caught, "Could not publish deal.");
      if (!insertStarted) pendingCodeRef.current = null;

      if (code === "23505") {
        pendingCodeRef.current = null;
        setError("Promo code already exists for this brand. Please try again.");
      } else if (/row-level security/i.test(message)) {
        setError(
          insertStarted
            ? "This deal could not be published for your brand. Ask an admin to confirm the brand is linked to this account, then try again."
            : "The deal image could not be uploaded. Try a JPEG or PNG under 5MB.",
        );
      } else {
        setError(message);
      }
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
      setSubmitStage("");
    }
  }, [
    user,
    brandLoading,
    brandName,
    brandId,
    brandError,
    title,
    offer,
    offerPayload,
    image,
    storeUrl,
    locationName,
    locationAddress,
    startAt,
    endAt,
    dealType,
    category,
    description,
    showStartDate,
    showEndDate,
    allowLeave,
    router,
  ]);

  return (
    <KeyboardFormScroll
      style={styles.root}
      contentContainerStyle={{
        padding: spacing.lg,
        paddingBottom: insets.bottom + spacing.xxl,
        gap: spacing.lg,
      }}
    >
        <Text style={styles.lead}>
          Complete the fields below and publish. Students will see the deal
          immediately, or as Coming Soon if you set a future start date.
        </Text>

        {(brandError || (!brandLoading && !brandId)) && (
          <Text style={styles.error}>
            {brandError ?? PARTNER_BRAND_REQUIRED_MESSAGE}
          </Text>
        )}

        <Text style={styles.section}>1. Deal information</Text>
        <FormField
          label="Title"
          value={title}
          onChangeText={setTitle}
          placeholder="Enter deal title"
        />
        <View style={styles.brandBox}>
          <Text style={styles.brandLabel}>Brand</Text>
          <Text style={styles.brandValue}>
            {brandLoading
              ? "Loading partner brand…"
              : brandName || "Not assigned"}
          </Text>
          <Text style={styles.brandHint}>Assigned by admin.</Text>
        </View>
        <Select
          label="Category"
          value={category}
          options={DEAL_CATEGORY_OPTIONS}
          onChange={setCategory}
        />
        <FormField
          label="Description (Optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="Add short terms or leave empty."
          multiline
        />

        <Text style={styles.section}>2. Offer details</Text>
        <Select
          label="Offer Type"
          value={offer.offerType}
          options={OFFER_TYPE_OPTIONS}
          onChange={handleOfferTypeChange}
        />
        <OfferStructureFields draft={offer} onChange={setOffer} />
        <Select
          label="Type"
          value={dealType}
          options={DEAL_TYPE_OPTIONS}
          onChange={setDealType}
        />
        {dealType === "Online" ? (
          <FormField
            label="Store URL (optional)"
            value={storeUrl}
            onChangeText={setStoreUrl}
            placeholder="https://shop.example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            hint="Students can open this after revealing the promo code."
          />
        ) : (
          <LocationField
            required
            nameLabel="Store name / branch"
            namePlaceholder="e.g. Cargills Food City, Bambalapitiya"
            name={locationName}
            address={locationAddress}
            onChangeName={setLocationName}
            onChangeAddress={setLocationAddress}
            hint="Where students redeem this deal. They can tap it to open Maps."
          />
        )}
        {offerPreview ? (
          <View style={styles.previewPill}>
            <Text style={styles.previewLabel}>Offer preview</Text>
            <Text style={styles.previewValue}>{offerPreview}</Text>
          </View>
        ) : null}

        <Text style={styles.section}>3. Launch schedule</Text>
        <DateTimeField
          label="Start / launch"
          value={startAt}
          onChange={setStartAt}
          optional
          hint="Leave empty to go live immediately. A future date shows as Coming Soon."
        />
        <ToggleRow
          label="Show start / launch date to students after it goes live"
          value={showStartDate}
          onChange={setShowStartDate}
        />
        <DateTimeField
          label="End"
          value={endAt}
          onChange={setEndAt}
          optional
          hint="Leave empty for no end date."
        />
        <ToggleRow
          label="Show end date to students"
          value={showEndDate}
          onChange={setShowEndDate}
        />

        <Text style={styles.section}>4. Deal image</Text>
        <ImagePickerField
          label="Cover Image"
          value={image}
          onChange={setImage}
          aspect={[16, 9]}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          label={
            published
              ? "Published"
              : isSubmitting
                ? submitStage || "Submitting…"
                : "Publish deal"
          }
          loading={isSubmitting}
          disabled={published || brandLoading || !brandId || !brandName}
          onPress={() => void handleSubmit()}
        />
    </KeyboardFormScroll>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.toggleRow}
    >
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.outlineVariant, true: colors.primaryContainer }}
        thumbColor={value ? colors.primary : colors.surfaceContainerHighest}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  lead: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurfaceVariant,
  },
  section: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onBackground,
    marginTop: spacing.sm,
  },
  brandBox: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLow,
  },
  brandLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  brandValue: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.onSurface,
  },
  brandHint: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  previewPill: {
    gap: 4,
    padding: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.primaryContainer,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onPrimaryContainer,
  },
  previewValue: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.onPrimaryContainer,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: colors.onSurface,
  },
  error: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
  },
});
