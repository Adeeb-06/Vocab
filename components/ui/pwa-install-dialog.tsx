"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { FiDownload, FiShare, FiX } from "react-icons/fi";
import { usePwaInstallPrompt } from "@/lib/pwa-install-context";
import { getInstallState, rememberInstalled, subscribeInstallState } from "@/lib/pwa-install";

export default function PwaInstallDialog() {
  const platform = useSyncExternalStore(subscribeInstallState, getInstallState, () => "unknown");
  const { installPrompt, clearInstallPrompt } = usePwaInstallPrompt();
  const dialog = useRef<HTMLDialogElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const shouldOpen = !dismissed && platform !== "unknown" && platform !== "installed"
    && (platform !== "desktop" || Boolean(installPrompt));

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (shouldOpen && !element.open) element.showModal();
    if (!shouldOpen && element.open) element.close();
  }, [shouldOpen]);

  async function install() {
    if (!installPrompt) {
      setShowSteps(true);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      clearInstallPrompt();
      if (choice.outcome === "accepted") {
        rememberInstalled();
        setDismissed(true);
      } else {
        setShowSteps(true);
      }
    } catch {
      setShowSteps(true);
    }
  }

  return (
    <dialog ref={dialog} onCancel={() => setDismissed(true)} onClose={() => setDismissed(true)} aria-labelledby="pwa-install-title" aria-describedby="pwa-install-description" className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-3xl border border-border bg-card p-5 text-foreground shadow-2xl backdrop:bg-foreground/45 sm:p-6">
      <button type="button" onClick={() => setDismissed(true)} aria-label="Close install prompt" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"><FiX className="h-5 w-5" /></button>
      <Image src="/fav300.png" alt="" width={300} height={300} className="mb-4 h-14 w-14 rounded-2xl" />
      <h2 id="pwa-install-title" className="text-xl font-bold tracking-tight">Add KAIROS to your home screen</h2>
      <p id="pwa-install-description" className="mt-2 text-sm leading-relaxed text-muted">Open your vocabulary lessons quickly from your phone or device.</p>
      {showSteps && (
        <div className="mt-4 rounded-xl bg-background p-3 text-sm leading-relaxed text-foreground" role="status">
          {platform === "ios"
            ? "In Safari, tap Share, choose Add to Home Screen, then tap Add."
            : "Open your browser menu and choose Install app or Add to Home Screen. If you’re in an in-app browser, open this page in Chrome or Safari first."}
        </div>
      )}
      <button type="button" onClick={showSteps && !installPrompt ? () => setDismissed(true) : install} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        {installPrompt ? <FiDownload aria-hidden="true" /> : <FiShare aria-hidden="true" />}
        {installPrompt ? "Install KAIROS" : showSteps ? "Got it" : "How to add KAIROS"}
      </button>
      <button type="button" onClick={() => setDismissed(true)} className="mt-1 min-h-11 w-full rounded-xl text-sm font-semibold text-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">Not now</button>
      {!installPrompt && platform !== "desktop" && (
        <button type="button" onClick={() => { rememberInstalled(); setDismissed(true); }} className="block min-h-9 w-full rounded-xl text-xs font-semibold text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary">I already added it</button>
      )}
    </dialog>
  );
}
