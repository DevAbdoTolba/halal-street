// Replay is a separate choice from signing the educational disclaimer.
const KEY = "daftar-clarity-opt-in";

export function replayAllowed(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
}

export function saveReplayChoice(enabled: boolean) {
  if (enabled) window.localStorage.setItem(KEY, "yes");
  else window.localStorage.removeItem(KEY);
}

export function signalReplayConsent(enabled: boolean) {
  window.clarity?.("consentv2", {
    ad_Storage: "denied",
    analytics_Storage: enabled ? "granted" : "denied",
  });
}
