export const rnMockState = {
  os: "ios",
  openUrlImpl: async () => true,
  openedUrls: [],
  alertCalls: [],
  keyboardDismissCount: 0,
  focusedInput: null,
  blurredInputs: [],
};

export function resetRnMock() {
  rnMockState.os = "ios";
  rnMockState.openUrlImpl = async () => true;
  rnMockState.openedUrls.length = 0;
  rnMockState.alertCalls.length = 0;
  rnMockState.keyboardDismissCount = 0;
  rnMockState.focusedInput = null;
  rnMockState.blurredInputs.length = 0;
}

export const Platform = {
  get OS() {
    return rnMockState.os;
  },
  select(spec) {
    return spec[rnMockState.os] ?? spec.default;
  },
};

export const Linking = {
  async openURL(url) {
    rnMockState.openedUrls.push(url);
    return rnMockState.openUrlImpl(url);
  },
};

export const Alert = {
  alert(title, message, buttons) {
    rnMockState.alertCalls.push({ title, message, buttons });
  },
};

export const Keyboard = {
  dismiss() {
    rnMockState.keyboardDismissCount += 1;
  },
};

export const TextInput = {
  State: {
    currentlyFocusedInput() {
      return rnMockState.focusedInput;
    },
    blurTextInput(input) {
      rnMockState.blurredInputs.push(input);
    },
  },
};
