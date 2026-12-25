"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallContextValue {
  installPrompt: InstallPromptEvent | null;
  clearInstallPrompt: () => void;
}

const PwaInstallContext = createContext<PwaInstallContextValue>({
  installPrompt: null,
  clearInstallPrompt: () => undefined,
});

export function usePwaInstallPrompt() {
  return useContext(PwaInstallContext);
}

export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleAppInstalled = () => setInstallPrompt(null);

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const clearInstallPrompt = () => setInstallPrompt(null);

  return (
    <PwaInstallContext.Provider value={{ installPrompt, clearInstallPrompt }}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </PwaInstallContext.Provider>
  );
}
