export const secureStoreMap = new Map();

export const secureStoreMockState = {
  failGet: false,
  failSet: false,
  calls: [],
};

export function resetSecureStoreMock() {
  secureStoreMap.clear();
  secureStoreMockState.failGet = false;
  secureStoreMockState.failSet = false;
  secureStoreMockState.calls.length = 0;
}

export async function getItemAsync(key) {
  secureStoreMockState.calls.push(["get", key]);
  if (secureStoreMockState.failGet) throw new Error("Keychain read error");
  return secureStoreMap.has(key) ? secureStoreMap.get(key) : null;
}

export async function setItemAsync(key, value) {
  secureStoreMockState.calls.push(["set", key]);
  if (secureStoreMockState.failSet) throw new Error("Keychain write error");
  secureStoreMap.set(key, value);
}

export async function deleteItemAsync(key) {
  secureStoreMockState.calls.push(["delete", key]);
  secureStoreMap.delete(key);
}
