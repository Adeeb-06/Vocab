"use client";

import { createContext, useContext } from "react";

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const PwaInstallContext = createContext<{
  installPrompt: InstallPromptEvent | null;
  clearInstallPrompt: () => void;
}>({ installPrompt: null, clearInstallPrompt: () => undefined });

export function usePwaInstallPrompt() {
  return useContext(PwaInstallContext);
}
