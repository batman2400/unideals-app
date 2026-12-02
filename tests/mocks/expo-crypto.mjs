import { randomBytes } from "node:crypto";

export const expoCryptoMockState = {
  calls: [],
  failGetRandomBytes: false,
};

export function resetExpoCryptoMock() {
  expoCryptoMockState.calls.length = 0;
  expoCryptoMockState.failGetRandomBytes = false;
}

export function getRandomBytes(byteCount) {
  expoCryptoMockState.calls.push(byteCount);
  if (expoCryptoMockState.failGetRandomBytes) {
    throw new Error("Mock CSPRNG failure");
  }
  return new Uint8Array(randomBytes(byteCount));
}
