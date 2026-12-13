import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { showDialog } from "@/lib/appDialog";

import { Button } from "@/components/Button";
import { FormField } from "@/components/FormField";
import { SegmentedControl } from "@/components/SegmentedControl";
import { UniversityPicker } from "@/components/UniversityPicker";
import { useAuth } from "@/context/AuthContext";
import { isAllowedStudentEmail } from "@/lib/studentEmailDomain";
import { supabase, toErrorMessage } from "@/lib/supabase";
import { isVerificationInFlight } from "@/lib/useVerificationRequest";
import {
  emailMatchesUniversity,
  findUniversityByEmail,
  mergeUniversityOptions,
  type UniversityDomainRow,
  type UniversityOption,
} from "@/lib/universities";
import { compressImage } from "@/lib/compressImage";
import {
  ID_UPLOAD_MAX_BYTES,
  assertIdImageType,
  uploadVerificationImage,
} from "@/lib/verificationDocuments";
import { colors, radius, spacing } from "@/theme";
import {
  IMAGE_UPLOAD_TIMEOUT_MESSAGE,
  IMAGE_UPLOAD_TIMEOUT_MS,
  REQUEST_TIMEOUT_MS,
  tookTooLongMessage,
  withTimeout,
} from "@/lib/withTimeout";
import type {
  InstitutionType,
  VerificationRpcResult,
} from "@/types/database";

type VerifyPath = "email_otp" | "manual";

interface ProofAsset {
  uri: string;
  mimeType: string | null;
  fileName: string | null;
  fileSize: number | null;
}

interface VerificationPanelProps {
  isSchoolStudent: boolean;
  requestStatus: string | null;
  rejectReason: string | null;
  formOpen: boolean;
  onFormOpenChange: (open: boolean) => void;
  onRequestChange: () => void;
  /** Yearly re-verification after expiry or during the renewal window. */
  renewal?: boolean;
  expiresOn?: string | null;
}

export function VerificationPanel({
  isSchoolStudent,
  requestStatus,
  rejectReason,
  formOpen,
  onFormOpenChange,
  onRequestChange,
  renewal = false,
  expiresOn,
}: VerificationPanelProps) {
  const { user } = useAuth();
  const inFlight = isVerificationInFlight(requestStatus);
  const isRejected = requestStatus === "rejected";

  const [path, setPath] = useState<VerifyPath>(
    isSchoolStudent ? "manual" : "email_otp",
  );
  const [manualName, setManualName] = useState("");
  const [allowedDomains, setAllowedDomains] = useState<string[]>([]);
  const [dbUniversities, setDbUniversities] = useState<UniversityDomainRow[]>(
    [],
  );
  const [domainsError, setDomainsError] = useState<string | null>(null);
  const [domainsLoading, setDomainsLoading] = useState(false);

  const universities = useMemo(
    () => mergeUniversityOptions(dbUniversities),
    [dbUniversities],
  );

  const activeRef = useRef(true);
  const loadAllowedDomains = useCallback(async () => {
    setDomainsLoading(true);
    try {
      const { data, error } = await withTimeout(
        supabase.from("allowed_domains").select("domain, institution_name"),
        REQUEST_TIMEOUT_MS,
        "Loading the university list timed out. Please try again.",
      );
      if (!activeRef.current) return;
      if (error) {
        setDomainsError(
          toErrorMessage(error, "Could not load the university email list."),
        );
        return;
      }

      const rows = (data ?? []) as UniversityDomainRow[];
      setDomainsError(null);
      setDbUniversities(rows);
      setAllowedDomains(
        rows
          .map((row) => String(row.domain ?? "").trim().toLowerCase())
          .filter(Boolean),
      );
    } catch (caught) {
      if (!activeRef.current) return;
      setDomainsError(
        toErrorMessage(caught, "Could not load the university email list."),
      );
    } finally {
      if (activeRef.current) setDomainsLoading(false);
    }
  }, []);

  useEffect(() => {
    activeRef.current = true;
    void loadAllowedDomains();
    return () => {
      activeRef.current = false;
    };
  }, [loadAllowedDomains]);

  useEffect(() => {
    if (isSchoolStudent) setPath("manual");
  }, [isSchoolStudent]);

  const otpSection = !isSchoolStudent ? (
    <>
      {domainsError ? (
        <View style={styles.rejectBox}>
          <Text style={styles.rejectTitle}>
            Could not load the university email list
          </Text>
          <Text style={styles.rejectBody}>{domainsError}</Text>
          <Button
            label={domainsLoading ? "Retrying…" : "Retry"}
            loading={domainsLoading}
            variant="ghost"
            onPress={() => void loadAllowedDomains()}
          />
        </View>
      ) : null}
      <EmailOtpForm
        allowedDomains={allowedDomains}
        universities={universities}
        onNotListed={
          inFlight
            ? undefined
            : (name) => {
                if (name.length >= 2) setManualName(name);
                setPath("manual");
              }
        }
        intro={
          inFlight
            ? "Have a university email? Choose your university and enter the code we send to verify immediately without waiting for ID review."
            : "Choose your university, then enter the 6-digit code we send. A correct code verifies you straight away. Status lasts 12 months."
        }
        onSubmitted={onRequestChange}
      />
    </>
  ) : null;

  if (inFlight) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>
          {renewal ? "Renewal pending" : "Verification pending"}
        </Text>
        <Text style={styles.pending}>
          Both sides of your student ID are with an admin for review.
        </Text>
        {otpSection}
      </View>
    );
  }

  if (!formOpen) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>
          {renewal ? "Re-verify for this year" : "Get verified"}
        </Text>
        {isRejected ? (
          <View style={styles.rejectBox}>
            <Text style={styles.rejectTitle}>
              Your last request was not approved
            </Text>
            <Text style={styles.rejectBody}>
              {rejectReason?.trim() || "Please submit a clearer request."}
            </Text>
          </View>
        ) : (
          <Text style={styles.body}>
            {renewal
              ? expiresOn
                ? `Student status is valid for 12 months. Re-verify by ${expiresOn} to keep deal codes and in-store tickets.`
                : "Student status expired. Re-verify to keep deal codes and in-store tickets."
              : "Verify your student status to unlock deal codes and in-store tickets. Status is valid for 12 months."}
          </Text>
        )}
        <Button
          label={
            isRejected
              ? "Resubmit verification"
              : renewal
                ? "Re-verify now"
                : "Get verified"
          }
          onPress={() => onFormOpenChange(true)}
        />
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        {renewal ? "Re-verify for this year" : "Get verified"}
      </Text>
      {isRejected ? (
        <View style={styles.rejectBox}>
          <Text style={styles.rejectTitle}>Your last request was not approved</Text>
          <Text style={styles.rejectBody}>
            {rejectReason?.trim() || "Please submit a clearer request."}
          </Text>
          <Text style={styles.body}>
            Use your university email if you have one, or submit again with a
            clear photo of the front and back of your student ID.
          </Text>
        </View>
      ) : (
        <Text style={styles.body}>
          {isSchoolStudent
            ? "School students send both sides of a student ID for admin review. Verification is valid for 12 months."
            : "A correct code sent to your university email verifies you immediately. If your university is not listed, upload your student ID for review."}
        </Text>
      )}

      {isSchoolStudent ? null : (
        <SegmentedControl
          options={[
            { value: "email_otp", label: "University email" },
            { value: "manual", label: "Student ID" },
          ]}
          value={path}
          onChange={setPath}
        />
      )}

      {path === "email_otp" && !isSchoolStudent ? (
        otpSection
      ) : (
        <ManualForm
          userId={user?.id}
          accountEmail={user?.email ?? ""}
          defaultType={isSchoolStudent ? "school" : "university"}
          initialName={manualName}
          onSubmitted={onRequestChange}
        />
      )}

      <Pressable onPress={() => onFormOpenChange(false)} style={styles.linkBtn}>
        <Text style={styles.linkLabel}>Not now</Text>
      </Pressable>
    </View>
  );
}

function EmailOtpForm({
  allowedDomains,
  universities,
  intro,
  onNotListed,
  onSubmitted,
}: {
  allowedDomains: readonly string[];
  universities: readonly UniversityOption[];
  intro: string;
  onNotListed?: (name: string) => void;
  onSubmitted: () => void;
}) {
  const [uniEmail, setUniEmail] = useState("");
  const [selectedUni, setSelectedUni] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [otpCode, setOtpCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const chosenUniversityName = useCallback(
    () => selectedUni.trim(),
    [selectedUni],
  );

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((value) => value - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const applyEmailUniversityMatch = useCallback(
    (email: string) => {
      const match = findUniversityByEmail(email, universities);
      if (match) setSelectedUni(match.name);
    },
    [universities],
  );

  const validateForm = useCallback((): string | null => {
    const institution = chosenUniversityName();
    if (!institution) return "Please choose your university.";
    const normalized = uniEmail.trim().toLowerCase();
    if (!normalized.includes("@")) return "Please enter a valid email address.";
    if (!isAllowedStudentEmail(normalized, allowedDomains)) {
      return "Please use your official university or institutional student email.";
    }
    const selected = universities.find((uni) => uni.name === selectedUni);
    if (selected && !emailMatchesUniversity(normalized, selected)) {
      const hint = selected.domains[0]
        ? ` Use your @${selected.domains[0]} address.`
        : "";
      return `That email does not match ${selected.name}.${hint}`;
    }
    return null;
  }, [
    allowedDomains,
    chosenUniversityName,
    selectedUni,
    uniEmail,
    universities,
  ]);

  const requestOtp = useCallback(async () => {
    if (inFlightRef.current) return;
    setError(null);
    const formError = validateForm();
    if (formError) {
      setError(formError);
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      const { data, error: invokeError } = await withTimeout(
        supabase.functions.invoke("send-verification-otp", {
          body: { email: uniEmail.trim().toLowerCase() },
        }),
        REQUEST_TIMEOUT_MS,
        tookTooLongMessage(
          "Sending the code",
          "the code may already have been sent.",
        ),
      );
      const payload = data as VerificationRpcResult | null;
      if (payload?.success) {
        setStep(2);
        setResendCooldown(60);
        return;
      }
      let reason = payload?.error;
      if (!reason && invokeError && "context" in invokeError) {
        const context = (
          invokeError as {
            context?: { json?: () => Promise<{ error?: string }> };
          }
        ).context;
        reason = (await context?.json?.().catch(() => null))?.error;
      }
      setError(reason || "Failed to send the verification code.");
    } catch (caught) {
      setError(toErrorMessage(caught, "Couldn't send the verification code."));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [uniEmail, validateForm]);

  const confirmOtp = useCallback(async () => {
    if (inFlightRef.current) return;
    setError(null);
    const institution = chosenUniversityName();
    if (!institution) {
      setError("Please choose your university.");
      return;
    }
    if (otpCode.length !== 6) {
      setError("Please enter a valid 6-digit code.");
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      const { data, error: rpcError } = await withTimeout(
        supabase.rpc("confirm_university_verification", {
          entered_email: uniEmail.trim().toLowerCase(),
          entered_code: otpCode,
          inst_name: institution,
          course: null,
          student_id: null,
          image_url: null,
          image_back_url: null,
        }),
        REQUEST_TIMEOUT_MS,
        tookTooLongMessage(
          "Checking the code",
          "you may already be verified. Pull to refresh before trying again.",
        ),
      );
      if (rpcError) throw rpcError;
      const result = data as VerificationRpcResult;
      if (result?.success) {
        onSubmitted();
      } else {
        setError(result?.error || "Verification failed.");
      }
    } catch (caught) {
      setError(toErrorMessage(caught, "An error occurred."));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [chosenUniversityName, onSubmitted, otpCode, uniEmail]);

  return (
    <View style={styles.form}>
      <Text style={styles.hint}>{intro}</Text>
      <UniversityPicker
        universities={universities}
        value={selectedUni}
        onChange={setSelectedUni}
        onNotListed={onNotListed}
      />
      <FormField
        label="University email"
        placeholder="you@university.ac.lk"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        importantForAutofill="yes"
        value={uniEmail}
        onChangeText={(next) => {
          setUniEmail(next);
          applyEmailUniversityMatch(next);
        }}
      />

      {step === 1 ? (
        <>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            label="Send verification code"
            loading={busy}
            onPress={() => void requestOtp()}
          />
        </>
      ) : (
        <>
          <Text style={styles.body}>
            Enter the 6-digit code sent to {uniEmail.trim().toLowerCase()}.
          </Text>
          <FormField
            label="Verification code"
            placeholder="123456"
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            importantForAutofill="yes"
            value={otpCode}
            onChangeText={setOtpCode}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            label="Confirm code"
            loading={busy}
            onPress={() => void confirmOtp()}
          />
          <Pressable
            disabled={resendCooldown > 0 || busy}
            onPress={() => void requestOtp()}
            style={styles.linkBtn}
          >
            <Text style={styles.linkLabel}>
              {resendCooldown > 0
                ? `Resend in ${resendCooldown}s`
                : "Resend code"}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function ManualForm({
  userId,
  accountEmail,
  defaultType,
  initialName = "",
  onSubmitted,
}: {
  userId: string | undefined;
  accountEmail: string;
  defaultType: InstitutionType;
  initialName?: string;
  onSubmitted: () => void;
}) {
  const [instType, setInstType] = useState<InstitutionType>(defaultType);
  const [instName, setInstName] = useState(initialName);
  const [course, setCourse] = useState("");
  const [studentId, setStudentId] = useState("");
  const [front, setFront] = useState<ProofAsset | null>(null);
  const [back, setBack] = useState<ProofAsset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlightRef = useRef(false);

  const institutionName = instName.trim();

  const submit = useCallback(async () => {
    if (inFlightRef.current) return;
    setError(null);
    if (!userId || !institutionName || !front || !back) {
      setError("Institution name and both sides of your student ID are required.");
      return;
    }
    if (instType === "university" && (!course.trim() || !studentId.trim())) {
      setError("Course details and student ID are required for university verification.");
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      const [frontPath, backPath] = await Promise.all([
        withTimeout(
          uploadVerificationImage({
            userId,
            uri: front.uri,
            mimeType: front.mimeType,
            fileName: front.fileName,
            fileSize: front.fileSize,
            side: "front",
          }),
          IMAGE_UPLOAD_TIMEOUT_MS,
          IMAGE_UPLOAD_TIMEOUT_MESSAGE,
        ),
        withTimeout(
          uploadVerificationImage({
            userId,
            uri: back.uri,
            mimeType: back.mimeType,
            fileName: back.fileName,
            fileSize: back.fileSize,
            side: "back",
          }),
          IMAGE_UPLOAD_TIMEOUT_MS,
          IMAGE_UPLOAD_TIMEOUT_MESSAGE,
        ),
      ]);

      const { data, error: rpcError } = await withTimeout(
        supabase.rpc("submit_manual_verification", {
          inst_type: instType,
          inst_name: institutionName,
          course: course.trim(),
          student_id: studentId.trim(),
          email: accountEmail || "unknown@example.com",
          image_url: frontPath,
          image_back_url: backPath,
        }),
        REQUEST_TIMEOUT_MS,
        tookTooLongMessage(
          "Sending your ID",
          "the request may already have been sent.",
        ),
      );
      if (rpcError) throw rpcError;
      const result = data as VerificationRpcResult;
      if (result?.success) {
        onSubmitted();
      } else {
        setError(result?.error || "Failed to submit verification request.");
      }
    } catch (caught) {
      setError(toErrorMessage(caught, "An error occurred during submission."));
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [
    accountEmail,
    back,
    course,
    front,
    institutionName,
    instType,
    onSubmitted,
    studentId,
    userId,
  ]);

  return (
    <View style={styles.form}>
      <Text style={styles.hint}>
        Use this if your university is not on the email list, or you do not
        have an institute email. Upload both sides of your student ID. An
        admin reviews it before you are verified.
      </Text>
      <SegmentedControl
        options={[
          { value: "university", label: "University" },
          { value: "school", label: "School" },
        ]}
        value={instType}
        onChange={setInstType}
      />
      <FormField
        label={instType === "school" ? "School name" : "University or institute"}
        placeholder={
          instType === "school" ? "School name" : "University or campus name"
        }
        value={instName}
        onChangeText={setInstName}
      />
      {instType === "university" ? (
        <>
          <FormField
            label="Course / faculty"
            placeholder="e.g. BSc Computer Science"
            value={course}
            onChangeText={setCourse}
          />
          <FormField
            label="Student ID number"
            placeholder="As printed on your ID"
            autoCapitalize="characters"
            value={studentId}
            onChangeText={setStudentId}
          />
        </>
      ) : (
        <>
          <FormField
            label="Grade / year"
            placeholder="e.g. Grade 12 / A/L"
            value={course}
            onChangeText={setCourse}
          />
          <FormField
            label="Student ID number"
            placeholder="If you have one"
            autoCapitalize="characters"
            value={studentId}
            onChangeText={setStudentId}
          />
        </>
      )}
      <FormField
        label="Contact email"
        value={accountEmail}
        editable={false}
      />
      <IdPhotoPicker label="Student ID — front" value={front} onChange={setFront} />
      <IdPhotoPicker label="Student ID — back" value={back} onChange={setBack} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        label="Submit for review"
        loading={busy}
        onPress={() => void submit()}
      />
    </View>
  );
}

function IdPhotoPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: ProofAsset | null;
  onChange: (next: ProofAsset) => void;
}) {
  const [preparing, setPreparing] = useState(false);

  const pick = useCallback(async () => {
    if (preparing) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog(
        "Permission needed",
        "Allow photo library access so you can upload student ID proof.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPreparing(true);
    try {
      const compressed = await compressImage({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        fileSize: asset.fileSize,
        mimeType: asset.mimeType,
        maxEdge: 2000,
        compress: 0.8,
      });
      if (
        compressed.fileSize != null &&
        compressed.fileSize > ID_UPLOAD_MAX_BYTES
      ) {
        showDialog(
          "Image too large",
          "That photo is still over 5MB after resizing. Please choose another.",
        );
        return;
      }
      const ext =
        compressed.mimeType === "image/png"
          ? "png"
          : compressed.mimeType === "image/webp"
            ? "webp"
            : "jpg";
      const base = asset.fileName?.replace(/\.\w+$/, "") || "id-photo";
      const fileName = `${base}.${ext}`;
      onChange({
        uri: compressed.uri,
        mimeType: assertIdImageType(compressed.mimeType, fileName),
        fileName,
        fileSize: compressed.fileSize,
      });
    } catch (error) {
      showDialog(
        "Couldn't prepare that image",
        error instanceof Error
          ? error.message
          : "Try a different photo. Large pictures are resized before upload.",
      );
    } finally {
      setPreparing(false);
    }
  }, [onChange, preparing]);

  return (
    <View style={styles.photoBlock}>
      <Button
        label={value ? `Change ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        variant="ghost"
        onPress={() => void pick()}
      />
      {preparing ? (
        <Text style={styles.photoHint}>Preparing image</Text>
      ) : value ? (
        <Text style={styles.fileName} numberOfLines={1}>
          {value.fileName || "Photo selected"}
        </Text>
      ) : (
        <Text style={styles.photoHint}>
          {label} · large photos are resized automatically
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.onBackground,
  },
  body: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.onSurfaceVariant,
  },
  pending: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.warning,
  },
  form: {
    gap: spacing.sm,
  },
  error: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.error,
  },
  linkBtn: {
    minHeight: 36,
    justifyContent: "center",
  },
  linkLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
  rejectBox: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.errorContainer,
  },
  rejectTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: colors.onErrorContainer,
  },
  rejectBody: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.onErrorContainer,
  },
  photoBlock: {
    gap: spacing.xs,
  },
  fileName: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  photoHint: {
    fontSize: 11,
    color: colors.onSurfaceVariant,
  },
});
