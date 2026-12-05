"use client";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

// The browser may offer installation before React is ready, so listen as early as possible.
let offer: InstallEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    offer = e as InstallEvent;
  });
}

/** Shown in a browser tab; hidden when JAM TRACK is opened as an installed app. */
export function InstallCard() {
  const [visible, setVisible] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setVisible(!standalone);
    const installed = () => setVisible(false);
    window.addEventListener("appinstalled", installed);
    return () => window.removeEventListener("appinstalled", installed);
  }, []);

  async function install() {
    if (!offer) return setHelp(true);
    const current = offer;
    offer = null; // each offer can be used once
    await current.prompt().catch(() => setHelp(true));
  }

  if (!visible) return null;
  return (
    <div className="card mt-4 text-left">
      <button type="button" className="btn-ghost w-full" onClick={install}>
        <Download className="size-4" />Install app
      </button>
      {help && (
        <div role="status" className="mt-3 space-y-1 text-sm text-muted">
          <p>Your browser did not offer the pop-up. Add it from the menu instead:</p>
          <p><b className="text-text">Android (Chrome):</b> tap ⋮, then Install app or Add to Home screen.</p>
          <p><b className="text-text">iPhone (Safari):</b> tap Share, then Add to Home Screen.</p>
          <p><b className="text-text">Computer:</b> use the install icon in the address bar.</p>
          <p>Opened from WhatsApp or another app? Open the link in Chrome or Safari first.</p>
        </div>
      )}
    </div>
  );
}
