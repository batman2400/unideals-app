import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(TESTS_DIR, "..");
const SRC_DIR = path.join(ROOT_DIR, "src");
const MOCKS_DIR = path.join(TESTS_DIR, "mocks");

const MOCK_MAP = new Map([
  ["react-native", path.join(MOCKS_DIR, "react-native.mjs")],
  ["expo-linking", path.join(MOCKS_DIR, "expo-linking.mjs")],
  ["expo-crypto", path.join(MOCKS_DIR, "expo-crypto.mjs")],
  ["expo-constants", path.join(MOCKS_DIR, "expo-constants.mjs")],
  ["expo-router", path.join(MOCKS_DIR, "expo-router.mjs")],
  ["expo-secure-store", path.join(MOCKS_DIR, "expo-secure-store.mjs")],
  [
    "@react-native-async-storage/async-storage",
    path.join(MOCKS_DIR, "async-storage.mjs"),
  ],
  ["@/lib/supabase", path.join(MOCKS_DIR, "supabase.mjs")],
]);

function resolveFileCandidate(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.mjs`,
    `${basePath}.js`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
    path.join(basePath, "index.mjs"),
    path.join(basePath, "index.js"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  const mocked = MOCK_MAP.get(specifier);
  if (mocked) {
    return { url: pathToFileURL(mocked).href, shortCircuit: true };
  }

  if (specifier.startsWith("@/")) {
    const target = path.join(SRC_DIR, specifier.slice(2));
    const url = resolveFileCandidate(target);
    if (url) return { url, shortCircuit: true };
  }

  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parentFile = fileURLToPath(context.parentURL);
    if (parentFile.startsWith(SRC_DIR)) {
      const target = path.resolve(path.dirname(parentFile), specifier);
      const url = resolveFileCandidate(target);
      if (url) return { url, shortCircuit: true };
    }
  }

  return nextResolve(specifier, context);
}
