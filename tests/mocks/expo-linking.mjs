export function parse(url) {
  const queryParams = {};
  const qIndex = url.indexOf("?");
  if (qIndex >= 0) {
    const hashIndex = url.indexOf("#", qIndex);
    const search =
      hashIndex >= 0 ? url.slice(qIndex + 1, hashIndex) : url.slice(qIndex + 1);
    for (const part of search.split("&")) {
      if (!part) continue;
      const eq = part.indexOf("=");
      if (eq < 0) {
        queryParams[decodeURIComponent(part)] = "";
      } else {
        const key = decodeURIComponent(part.slice(0, eq));
        const val = decodeURIComponent(part.slice(eq + 1).replace(/\+/g, " "));
        queryParams[key] = val;
      }
    }
  }
  return { queryParams };
}

export function createURL(path) {
  const clean = String(path ?? "").replace(/^\/+/, "");
  return `unideals://${clean}`;
}
