"use client";

import { useState, useSyncExternalStore } from "react";
import { FiCheck, FiDownload, FiShare, FiSmartphone } from "react-icons/fi";
import { usePwaInstallPrompt } from "@/app/providers";

type MobilePlatform = "ios" | "android" | "other";

let installedFromEvent = false;

function getMobilePlatform(): MobilePlatform | "server" {
  if (typeof navigator === "undefined") return "server";
  const userAgent = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/i.test(userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return /Mobile/i.test(userAgent) ? "other" : "server";
}

function subscribeToInstallState(onChange: () => void) {
  const handleInstalled = () => {
    installedFromEvent = true;
    onChange();
  };
  window.addEventListener("appinstalled", handleInstalled);
  return () => window.removeEventListener("appinstalled", handleInstalled);
}

function getInstalledState() {
  return installedFromEvent
    || window.matchMedia("(display-mode: standalone)").matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

export default function PwaInstallCard() {
  const { installPrompt, clearInstallPrompt } = usePwaInstallPrompt();
  const platform = useSyncExternalStore(() => () => undefined, getMobilePlatform, () => "server");
  const installed = useSyncExternalStore(subscribeToInstallState, getInstalledState, () => false);
  const [showSteps, setShowSteps] = useState(false);
  const [message, setMessage] = useState("");

  async function installApp() {
    if (!installPrompt) {
      setShowSteps((current) => !current);
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      clearInstallPrompt();
      if (choice.outcome === "accepted") installedFromEvent = true;
      else setMessage("You can install KAIROS any time from your browser menu.");
    } catch {
      setMessage("Open your browser menu and choose Install app or Add to Home Screen.");
    }
  }

  if (platform === "server" || installed) return null;

  const hasNativePrompt = Boolean(installPrompt);
  const actionLabel = hasNativePrompt ? "Install KAIROS" : platform === "ios" ? "How to add it" : "Show install steps";

  return (
    <section aria-labelledby="install-app-title" className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="flex items-start gap-3 bg-sage/60 p-4 sm:p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-card text-primary shadow-sm"><FiSmartphone aria-hidden="true" className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="install-app-title" className="text-base font-bold text-foreground">Use KAIROS like an app</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">Add it to your home screen for quick, full-screen access to your learning.</p>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <button type="button" onClick={installApp} aria-expanded={showSteps} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto sm:min-w-48">
          {hasNativePrompt ? <FiDownload aria-hidden="true" className="h-4 w-4" /> : <FiShare aria-hidden="true" className="h-4 w-4" />}
          {actionLabel}
        </button>

        {showSteps && (
          <div className="mt-4 rounded-2xl border border-border bg-background p-3.5 sm:p-4">
            <p className="text-sm font-bold text-foreground">{platform === "ios" ? "Add KAIROS from Safari" : "Install from your browser"}</p>
            <ol className="mt-2 space-y-2 text-sm leading-relaxed text-muted">
              {platform === "ios" ? <>
                <li className="flex gap-2"><span className="font-bold text-primary">1.</span><span>Open this page in Safari and tap the <FiShare aria-label="Share" className="mx-0.5 inline h-3.5 w-3.5 text-primary" /> Share button.</span></li>
                <li className="flex gap-2"><span className="font-bold text-primary">2.</span><span>Choose <strong className="font-semibold text-foreground">Add to Home Screen</strong>.</span></li>
                <li className="flex gap-2"><span className="font-bold text-primary">3.</span><span>Tap <strong className="font-semibold text-foreground">Add</strong> to finish.</span></li>
              </> : <>
                <li className="flex gap-2"><span className="font-bold text-primary">1.</span><span>Open your browser menu.</span></li>
                <li className="flex gap-2"><span className="font-bold text-primary">2.</span><span>Choose <strong className="font-semibold text-foreground">Install app</strong> or <strong className="font-semibold text-foreground">Add to Home Screen</strong>.</span></li>
              </>}
            </ol>
          </div>
        )}

        {message && <p role="status" className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted"><FiCheck aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />{message}</p>}
      </div>
    </section>
  );
}
