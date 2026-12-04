import { useLayoutEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PressableScale } from "@/components/PressableScale";
import { SheetEnter } from "@/components/SheetEnter";
import { dismissKeyboard } from "@/lib/autofillKeyboard";
import { motion } from "@/theme/motion";
import {
  closeDialog,
  subscribeDialog,
  type DialogButton,
  type DialogRequest,
} from "@/lib/appDialog";
import { MIN_TAP_TARGET, colors, radius, spacing } from "@/theme";

export function AppDialogHost() {
  const [request, setRequest] = useState<DialogRequest | null>(null);
  const latest = useRef<DialogRequest | null>(null);
  if (request) latest.current = request;
  const card = request ?? latest.current;

  useLayoutEffect(() => subscribeDialog(setRequest), []);

  const dismissFromChrome = () => {
    if (!request) return;
    const cancel = request.buttons.find((button) => button.style === "cancel");
    if (cancel) {
      closeDialog(cancel);
      return;
    }
    const only = request.buttons.length === 1 ? request.buttons[0] : null;
    if (only && only.style !== "destructive") {
      closeDialog(only);
    }
  };

  return (
    <Modal
      visible={request != null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismissFromChrome}
      onShow={dismissKeyboard}
    >
      {card ? (
        <DialogCard request={card} onBackdrop={dismissFromChrome} />
      ) : null}
    </Modal>
  );
}

function DialogCard({
  request,
  onBackdrop,
}: {
  request: DialogRequest;
  onBackdrop: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const stacked =
    request.buttons.length !== 2 ||
    width < 360 ||
    request.buttons.some((button) => button.text.length > 12);

  return (
    <Pressable
      accessibilityLabel="Dismiss dialog"
      onPress={onBackdrop}
      style={[
        styles.backdrop,
        {
          paddingTop: Math.max(insets.top, spacing.xl),
          paddingBottom: Math.max(insets.bottom, spacing.xl),
        },
      ]}
    >
      <SheetEnter
        key={`${request.title}:${request.message ?? ""}:${request.buttons
          .map((button) => button.text)
          .join("|")}`}
        distance={12}
        scaleFrom={0.96}
        accessibilityRole="alert"
        accessibilityLabel={
          request.message ? `${request.title}. ${request.message}` : request.title
        }
        onStartShouldSetResponder={() => true}
        style={styles.card}
      >
        <Text style={styles.title}>{request.title}</Text>
        {request.message ? (
          <ScrollView
            style={styles.messageScroll}
            bounces={false}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.message}>{request.message}</Text>
          </ScrollView>
        ) : null}
        <View style={[styles.actions, stacked ? styles.actionsStacked : styles.actionsRow]}>
          {request.buttons.map((button) => (
            <DialogAction
              key={`${button.style ?? "default"}-${button.text}`}
              button={button}
              stacked={stacked}
            />
          ))}
        </View>
      </SheetEnter>
    </Pressable>
  );
}

function DialogAction({
  button,
  stacked,
}: {
  button: DialogButton;
  stacked: boolean;
}) {
  const tone = button.style === "destructive"
    ? "destructive"
    : button.style === "cancel"
      ? "cancel"
      : "primary";

  return (
    <PressableScale
      accessibilityRole="button"
      onPress={() => closeDialog(button)}
      scaleTo={motion.pressScale.button}
      style={[
        styles.action,
        stacked ? styles.actionStacked : styles.actionInline,
        tone === "primary" && styles.actionPrimary,
        tone === "destructive" && styles.actionDestructive,
        tone === "cancel" && styles.actionCancel,
      ]}
    >
      <Text
        style={[
          styles.actionLabel,
          tone === "primary" && styles.actionLabelPrimary,
          tone === "destructive" && styles.actionLabelOnFill,
          tone === "cancel" && styles.actionLabelCancel,
        ]}
      >
        {button.text}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    backgroundColor: "rgba(14, 14, 14, 0.48)",
  },
  card: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 400,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    borderRadius: 28,
    backgroundColor: colors.surfaceContainerLowest,
    gap: spacing.md,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 12,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: colors.onBackground,
  },
  messageScroll: {
    maxHeight: 240,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.onSurfaceVariant,
  },
  actions: {
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  actionsRow: {
    flexDirection: "row",
  },
  actionsStacked: {
    flexDirection: "column",
  },
  action: {
    minHeight: MIN_TAP_TARGET + 4,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  actionInline: {
    flex: 1,
  },
  actionStacked: {
    alignSelf: "stretch",
  },
  actionPrimary: {
    backgroundColor: colors.primary,
  },
  actionDestructive: {
    backgroundColor: colors.error,
  },
  actionCancel: {
    backgroundColor: colors.surfaceContainer,
  },
  actionLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  actionLabelPrimary: {
    color: colors.onPrimary,
  },
  actionLabelOnFill: {
    color: colors.onError,
  },
  actionLabelCancel: {
    color: colors.onSurface,
  },
});
