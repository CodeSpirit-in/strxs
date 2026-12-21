"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "cm90_pwa_install_dismissed";

export function PwaInstallButton({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "banner" | "menu";
}) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const iosDevice = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const wasDismissed = window.localStorage.getItem(DISMISS_KEY) === "1";

    const id = window.setTimeout(() => {
      setIsInstalled(standalone);
      setIsIos(iosDevice);
      setDismissed(wasDismissed);
    }, 0);

    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }

    function handleInstalled() {
      setIsInstalled(true);
      setDeferredPrompt(null);
      toast.success("App added to your home screen!");
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }

    if (isIos) {
      toast.info("Safari mein Share icon dabao → 'Add to Home Screen' select karo.");
      return;
    }

    toast.info("Chrome menu (⋮) kholo → 'Install app' ya 'Add to Home screen' tap karo.");
  }

  if (isInstalled) return null;

  if (variant === "banner") {
    if (dismissed || (!deferredPrompt && !isIos)) return null;
    return (
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#DCEADF] bg-[#EAF5EC] px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4F9D69] text-white">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#202820]">Install as Home Screen App</p>
            <p className="text-[11px] text-[#546654] truncate">
              {deferredPrompt
                ? "Launch directly like a native app from your home screen."
                : "Tap Share → Add to Home Screen in Safari."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button size="sm" onClick={handleInstall} className="h-8 text-xs">
            <Download className="h-3.5 w-3.5" />
            Install
          </Button>
          <button
            type="button"
            aria-label="Dismiss install banner"
            onClick={() => {
              setDismissed(true);
              window.localStorage.setItem(DISMISS_KEY, "1");
            }}
            className="rounded-lg p-1 text-[#546654] hover:bg-white/60 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (variant === "menu") {
    return (
      <button
        type="button"
        onClick={handleInstall}
        className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#DCEADF] bg-[#EAF5EC] p-4 text-xs font-semibold text-[#347A4D] cursor-pointer hover:bg-[#dceee0] transition-colors"
      >
        <Download className="h-5 w-5 text-[#347A4D]" />
        <span>Install App</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleInstall}
      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5EBE5] bg-white px-3 py-2 text-xs font-medium text-[#347A4D] transition-colors hover:bg-[#EAF5EC] cursor-pointer"
    >
      <Download className="h-3.5 w-3.5" />
      <span>Install App</span>
    </button>
  );
}
