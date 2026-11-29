import { Keyboard, TextInput } from "react-native";

/** Wait so a credential fill can land in the next field before the keyboard closes. */
const AUTOFILL_QUIET_MS = 480;

export type AutofillFieldKind =
  | "email"
  | "password"
  | "otp"
  | "name"
  | "phone"
  | "code"
  | "query";

type AutofillHints = {
  secureTextEntry?: boolean | null;
  autoComplete?: string | null;
  textContentType?: string | null;
  keyboardType?: string | null;
  maxLength?: number | null;
};

let dismissTimer: ReturnType<typeof setTimeout> | null = null;

function cancelDismiss(): void {
  if (!dismissTimer) return;
  clearTimeout(dismissTimer);
  dismissTimer = null;
}

/** Blur the focused field and close the keyboard. */
export function dismissKeyboard(): void {
  cancelDismiss();
  const state = TextInput.State;
  const focused = state.currentlyFocusedInput?.() ?? null;
  if (focused) state.blurTextInput(focused);
  Keyboard.dismiss();
}

export function inferAutofillKind(hints: AutofillHints): AutofillFieldKind | null {
  const auto = hints.autoComplete ?? "";
  const content = (hints.textContentType ?? "").toLowerCase();

  if (
    hints.secureTextEntry ||
    auto.includes("password") ||
    content.includes("password")
  ) {
    return "password";
  }

  if (
    hints.keyboardType === "email-address" ||
    auto === "email" ||
    content === "emailaddress"
  ) {
    return "email";
  }

  if (
    hints.keyboardType === "phone-pad" ||
    auto === "tel" ||
    content === "telephonenumber"
  ) {
    return "phone";
  }

  if (
    content === "onetimecode" ||
    auto === "sms-otp" ||
    auto === "one-time-code" ||
    (hints.keyboardType === "number-pad" &&
      typeof hints.maxLength === "number" &&
      hints.maxLength > 0 &&
      hints.maxLength <= 8)
  ) {
    return "otp";
  }

  if (
    auto === "name" ||
    auto === "username" ||
    content === "name" ||
    content === "username"
  ) {
    return "name";
  }

  return null;
}

function fillLooksComplete(
  next: string,
  kind: AutofillFieldKind,
  maxLength?: number | null,
): boolean {
  if (kind === "email") return next.includes("@") && next.includes(".");
  if (kind === "password") return next.length >= 6;
  if (kind === "phone") return next.replace(/\D/g, "").length >= 9;
  if (kind === "otp") return next.length >= (maxLength ?? 4);
  if (kind === "name") return /\s/.test(next.trim()) && next.trim().length > 3;
  if (kind === "code") return next.trim().length >= 4;
  return next.trim().length > 1;
}

/**
 * OS autofill, SMS codes, and the suggestion strip insert many characters at
 * once. A normal keystroke does not. After a short quiet period the keyboard
 * closes so the next action (Sign in, Confirm, Verify) is on screen.
 */
export function noteAutofillChange(
  previous: string,
  next: string,
  kind: AutofillFieldKind | null,
  maxLength?: number | null,
): void {
  if (!kind) return;

  const delta = next.length - previous.length;
  // A repeated autofill event can report the same text. Don't cancel the
  // pending close. Typing or deleting means the person is still editing.
  if (delta === 0) return;
  if (delta < 0 || delta === 1) {
    cancelDismiss();
    return;
  }

  if (!fillLooksComplete(next, kind, maxLength)) return;

  cancelDismiss();
  dismissTimer = setTimeout(() => {
    dismissTimer = null;
    dismissKeyboard();
  }, AUTOFILL_QUIET_MS);
}
