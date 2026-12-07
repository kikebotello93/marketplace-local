"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Banner = { kind: "native"; event: InstallPromptEvent } | { kind: "ios" };

const dismissedKey = "mercado-local:install-banner-dismissed-until";
const dismissalDuration = 7 * 24 * 60 * 60 * 1000;

function recentlyDismissed() {
  try {
    return Number(window.localStorage.getItem(dismissedKey)) > Date.now();
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    window.localStorage.setItem(dismissedKey, String(Date.now() + dismissalDuration));
  } catch {
    // El banner también se oculta si el navegador bloquea el almacenamiento.
  }
}

export function InstallPwaBanner() {
  const [banner, setBanner] = useState<Banner | null>(null);
  const dismissed = useRef(false);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const browser = navigator as Navigator & { standalone?: boolean };
    const ua = browser.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua)
      || (/Macintosh/.test(ua) && browser.maxTouchPoints > 1);
    const isIOSSafari = isIOS && /Version\/[\d.]+.*Safari\//.test(ua)
      && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
    let installed = false;

    function shouldHide() {
      return installed || dismissed.current || displayMode.matches || browser.standalone || recentlyDismissed();
    }

    function updateBanner() {
      if (shouldHide()) {
        setBanner(null);
      } else if (isIOSSafari) {
        setBanner((current) => current ?? { kind: "ios" });
      }
    }

    function onInstallPrompt(event: Event) {
      event.preventDefault();
      if (!shouldHide()) setBanner({ kind: "native", event: event as InstallPromptEvent });
    }

    function onInstalled() {
      installed = true;
      setBanner(null);
    }

    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    displayMode.addEventListener("change", updateBanner);
    const frame = window.requestAnimationFrame(updateBanner);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      displayMode.removeEventListener("change", updateBanner);
    };
  }, []);

  function dismiss() {
    dismissed.current = true;
    rememberDismissal();
    setBanner(null);
  }

  async function install(event: InstallPromptEvent) {
    setBanner(null);
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "dismissed") dismiss();
    } catch {
      dismiss();
    }
  }

  if (!banner) return null;

  return (
    <aside
      aria-label="Instalar Mercado Local"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-emerald-950 p-2.5 text-white shadow-lg sm:gap-3 sm:px-3 [body:has(.cart-bar)_&]:bottom-[calc(max(1rem,env(safe-area-inset-bottom))+var(--cart-bar-height,3.75rem)+0.5rem)] [body:has(.cart-notice)_&]:hidden"
    >
      {banner.kind === "ios" ? (
        <>
          <Share className="size-5 shrink-0 text-emerald-200" aria-hidden />
          <p className="flex-1 text-sm leading-snug">
            Para instalar en iPhone: toca <strong>Compartir</strong> y luego <strong>«Agregar a inicio»</strong>.
          </p>
        </>
      ) : (
        <>
          <Download className="size-5 shrink-0 text-emerald-200" aria-hidden />
          <p className="flex-1 text-sm font-semibold">Mercado Local como app</p>
          <button
            type="button"
            aria-label="Instalar app"
            onClick={() => void install(banner.event)}
            className="min-h-11 shrink-0 rounded-xl bg-emerald-100 px-3 text-sm font-bold text-emerald-950 hover:bg-white"
          >
            Instalar
          </button>
        </>
      )}
      <button
        type="button"
        aria-label="Cerrar aviso de instalación"
        onClick={dismiss}
        className="grid size-11 shrink-0 place-items-center rounded-xl text-emerald-100 hover:bg-white/10"
      >
        <X size={19} aria-hidden />
      </button>
    </aside>
  );
}
