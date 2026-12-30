"use client";

import { useEffect, useState } from "react";
import PwaInstallDialog from "@/components/ui/pwa-install-dialog";
import ButtonSound from "@/components/ui/button-sound";
import { PwaInstallContext, type InstallPromptEvent } from "@/lib/pwa-install-context";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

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
        <ButtonSound />
        {children}
        <PwaInstallDialog />
      </QueryClientProvider>
    </PwaInstallContext.Provider>
  );
}
