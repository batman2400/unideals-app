export const rnMockState = {
  os: "ios",
  openUrlImpl: async () => true,
  openedUrls: [],
};

export function resetRnMock() {
  rnMockState.os = "ios";
  rnMockState.openUrlImpl = async () => true;
  rnMockState.openedUrls.length = 0;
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
