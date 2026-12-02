export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1;

export const secureStoreMap = new Map();

export const secureStoreMockState = {
  failGet: false,
  failSet: false,
  calls: [],
  lastOptions: null,
};

export function resetSecureStoreMock() {
  secureStoreMap.clear();
  secureStoreMockState.failGet = false;
  secureStoreMockState.failSet = false;
  secureStoreMockState.calls.length = 0;
  secureStoreMockState.lastOptions = null;
}

export async function getItemAsync(key) {
  secureStoreMockState.calls.push(["get", key]);
  if (secureStoreMockState.failGet) throw new Error("Keychain read error");
  return secureStoreMap.has(key) ? secureStoreMap.get(key) : null;
}

export async function setItemAsync(key, value, options) {
  secureStoreMockState.calls.push(["set", key]);
  secureStoreMockState.lastOptions = options ?? null;
  if (secureStoreMockState.failSet) throw new Error("Keychain write error");
  secureStoreMap.set(key, value);
}

export async function deleteItemAsync(key) {
  secureStoreMockState.calls.push(["delete", key]);
  secureStoreMap.delete(key);
}
