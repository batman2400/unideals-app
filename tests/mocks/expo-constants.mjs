export const constantsMockState = {
  nativeAppVersion: "0.1.0",
  expoConfig: { version: "0.1.0" },
};

export function resetConstantsMock() {
  constantsMockState.nativeAppVersion = "0.1.0";
  constantsMockState.expoConfig = { version: "0.1.0" };
}

export default {
  get nativeAppVersion() {
    return constantsMockState.nativeAppVersion;
  },
  get expoConfig() {
    return constantsMockState.expoConfig;
  },
};
