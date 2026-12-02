import { Alert, Keyboard } from "react-native";

export type DialogButtonStyle = "default" | "cancel" | "destructive";

export type DialogButton = {
  text: string;
  style?: DialogButtonStyle;
  onPress?: () => void;
};

export type DialogRequest = {
  title: string;
  message?: string;
  buttons: DialogButton[];
};

type Listener = (request: DialogRequest | null) => void;

let listener: Listener | null = null;
let active = false;
const queue: DialogRequest[] = [];

export function subscribeDialog(next: Listener): () => void {
  listener = next;
  return () => {
    if (listener === next) {
      listener = null;
      active = false;
      queue.length = 0;
    }
  };
}

function present(request: DialogRequest): void {
  active = true;
  listener?.(request);
}

/**
 * In-app replacement for `Alert.alert`. Same call shape, so confirmations and
 * notices share one dialog that matches the rest of the app.
 */
export function showDialog(
  title: string,
  message?: string,
  buttons?: DialogButton[],
): void {
  const request: DialogRequest = {
    title,
    message: message?.trim() ? message : undefined,
    buttons:
      buttons && buttons.length > 0 ? buttons : [{ text: "OK", style: "default" }],
  };

  Keyboard.dismiss();

  if (!listener) {
    Alert.alert(title, message, buttons);
    return;
  }

  if (active) {
    queue.push(request);
    return;
  }

  present(request);
}

/** Close the current dialog. `button.onPress` runs after the next one is shown. */
export function closeDialog(button?: DialogButton): void {
  if (!active) return;
  const follow = button?.onPress;
  const next = queue.shift() ?? null;
  active = next != null;
  listener?.(next);
  if (follow) setTimeout(follow, 0);
}
