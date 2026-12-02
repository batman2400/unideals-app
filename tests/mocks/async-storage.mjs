export const asyncStorageMap = new Map();

export function resetAsyncStorageMock() {
  asyncStorageMap.clear();
}

export default {
  async getItem(key) {
    return asyncStorageMap.has(key) ? asyncStorageMap.get(key) : null;
  },
  async setItem(key, value) {
    asyncStorageMap.set(key, value);
  },
  async removeItem(key) {
    asyncStorageMap.delete(key);
  },
};
