const KEY_MAP: Array<[string, string]> = [
  ["halal-street-legal-pledge", "daftar-legal-pledge"],
  ["halal-street-journal", "daftar-journal"],
  ["halal-street-opinions", "daftar-opinions"],
  ["halal-street-alerts", "daftar-alerts"],
];

function moveKey(from: string, to: string) {
  const previous = window.localStorage.getItem(from);
  if (previous == null) return;
  if (window.localStorage.getItem(to) == null) window.localStorage.setItem(to, previous);
  window.localStorage.removeItem(from);
}

export function migrateLegacyStorage() {
  if (typeof window === "undefined") return;
  try {
    for (const [from, to] of KEY_MAP) moveKey(from, to);
    const drawingKeys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith("halal-street-drawings:")) drawingKeys.push(key);
    }
    for (const key of drawingKeys) {
      moveKey(key, `daftar-drawings:${key.slice("halal-street-drawings:".length)}`);
    }
  } catch {
    // Keep the current session usable if storage is blocked.
  }
}
