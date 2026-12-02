import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { closeDialog, showDialog, subscribeDialog } from "@/lib/appDialog";
import {
  dismissKeyboard,
  inferAutofillKind,
  noteAutofillChange,
} from "@/lib/autofillKeyboard";
import {
  floatingTabBarBottomOffset,
  floatingTabBarViewportInset,
  tabBarHideSlack,
  tabBarListBottomPadding,
} from "@/lib/tabBar";
import { resetRnMock, rnMockState } from "./mocks/react-native.mjs";

describe("appDialog queue and lifecycle", () => {
  beforeEach(() => {
    resetRnMock();
  });

  it("falls back to Alert.alert when no host is subscribed", () => {
    showDialog("Notice", "No host mounted");
    assert.equal(rnMockState.keyboardDismissCount, 1);
    assert.equal(rnMockState.alertCalls.length, 1);
    assert.equal(rnMockState.alertCalls[0]?.title, "Notice");
  });

  it("queues concurrent dialogs, fires button callbacks, and resets state on unsubscribe", () => {
    const shown = [];
    const unsubscribe = subscribeDialog((req) => shown.push(req));

    showDialog("First", "Body 1");
    showDialog("Second", "   ", [{ text: "Continue", onPress: () => shown.push("cb") }]);

    assert.equal(shown.length, 1);
    assert.equal(shown[0]?.title, "First");
    assert.equal(shown[0]?.message, "Body 1");

    closeDialog(shown[0]?.buttons[0]);
    assert.equal(shown.length, 2);
    assert.equal(shown[1]?.title, "Second");
    assert.equal(shown[1]?.message, undefined);

    // Unsubscribe while Second is still active must clear active & queue
    unsubscribe();

    const remounted = [];
    const unsub2 = subscribeDialog((req) => remounted.push(req));
    showDialog("Fresh", "After remount");
    assert.equal(remounted.length, 1);
    assert.equal(remounted[0]?.title, "Fresh");
    unsub2();
  });
});

describe("autofillKeyboard helpers", () => {
  beforeEach(() => {
    resetRnMock();
  });

  it("infers autofill field kinds accurately", () => {
    assert.equal(inferAutofillKind({ secureTextEntry: true }), "password");
    assert.equal(
      inferAutofillKind({ keyboardType: "email-address" }),
      "email",
    );
    assert.equal(inferAutofillKind({ autoComplete: "tel" }), "phone");
    assert.equal(
      inferAutofillKind({ keyboardType: "number-pad", maxLength: 6 }),
      "otp",
    );
    assert.equal(inferAutofillKind({ textContentType: "username" }), "name");
    assert.equal(inferAutofillKind({}), null);
  });

  it("dismisses keyboard after complete autofill and cancels on typing/deletion", async () => {
    const handle = { id: 101 };
    rnMockState.focusedInput = handle;

    dismissKeyboard();
    assert.deepEqual(rnMockState.blurredInputs, [handle]);
    assert.equal(rnMockState.keyboardDismissCount, 1);

    resetRnMock();
    rnMockState.focusedInput = handle;

    // Multi-char complete autofill schedules dismiss after 480ms, then single-char typing cancels it
    noteAutofillChange("", "student@uom.lk", "email");
    noteAutofillChange("student@uom.lk", "student@uom.lka", "email");
    await new Promise((r) => setTimeout(r, 520));
    assert.equal(rnMockState.keyboardDismissCount, 0);

    // Repeated delta === 0 does not cancel pending timer
    noteAutofillChange("", "123456", "otp", 6);
    noteAutofillChange("123456", "123456", "otp", 6);
    await new Promise((r) => setTimeout(r, 530));
    assert.equal(rnMockState.keyboardDismissCount, 1);
    assert.deepEqual(rnMockState.blurredInputs, [handle]);
  });
});

describe("tabBar SDK 58 bottom inset helpers", () => {
  beforeEach(() => {
    resetRnMock();
  });

  it("computes platform bottom offsets, viewport inset, and hide slack", () => {
    rnMockState.os = "ios";
    assert.equal(floatingTabBarBottomOffset(34), 26);
    assert.equal(floatingTabBarBottomOffset(0), 12);

    rnMockState.os = "android";
    assert.equal(floatingTabBarBottomOffset(24), 32);
    assert.equal(floatingTabBarBottomOffset(0), 12);

    assert.equal(
      tabBarListBottomPadding(24),
      floatingTabBarViewportInset(24) + 24,
    );
    assert.ok(tabBarHideSlack(24) > 0);
  });
});
