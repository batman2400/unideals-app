import { register } from "node:module";

if (typeof globalThis.__DEV__ === "undefined") {
  globalThis.__DEV__ = false;
}

register("./loader-hooks.mjs", import.meta.url);
