const installedKey = "kairos-installed";
const installedEvent = "kairos-install-state";

export function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

export function getInstallState() {
  if (typeof window === "undefined") return "unknown";
  if (isStandalone()) return "installed";
  try {
    if (localStorage.getItem(installedKey) === "true") return "installed";
  } catch { /* Storage can be unavailable in private browsers. */ }
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(agent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
  return /Android|Mobile/i.test(agent) ? "mobile" : "desktop";
}

export function rememberInstalled() {
  try { localStorage.setItem(installedKey, "true"); } catch { /* Standalone detection still works. */ }
  window.dispatchEvent(new Event(installedEvent));
}

export function subscribeInstallState(callback: () => void) {
  const handleInstalled = () => rememberInstalled();
  window.addEventListener("appinstalled", handleInstalled);
  window.addEventListener(installedEvent, callback);
  window.addEventListener("storage", callback);
  const displayMode = window.matchMedia("(display-mode: standalone)");
  displayMode.addEventListener("change", callback);
  if (isStandalone()) rememberInstalled();
  return () => {
    window.removeEventListener("appinstalled", handleInstalled);
    window.removeEventListener(installedEvent, callback);
    window.removeEventListener("storage", callback);
    displayMode.removeEventListener("change", callback);
  };
}
