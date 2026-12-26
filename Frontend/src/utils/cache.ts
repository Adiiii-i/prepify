const PREFIX = "prepify_swr_";

function cacheKey(key: string): string {
  const scope = localStorage.getItem("username") || "guest";
  return `${PREFIX}${scope}_${key}`;
}

export function getCached<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(cacheKey(key));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setCached<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(cacheKey(key), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}
