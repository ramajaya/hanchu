import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { Share } from "@capacitor/share";
import { createRoot } from "react-dom/client";
import { parentOf, tokenFromLink } from "@/lib/links";
import { platform } from "@/lib/platform";
import "./app.css";
import { navigate } from "./navigation";
import { Screens } from "./screens";

// Older web views only offer randomUUID on pages they count as secure.
crypto.randomUUID ??= () =>
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (+digit ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+digit / 4)))).toString(16),
  ) as ReturnType<typeof crypto.randomUUID>;

platform.isApp = true;
platform.origin = import.meta.env.VITE_ORIGIN ?? "https://hanchu.vercel.app";
platform.share = async (options) => void (await Share.share(options));

// Phones may clear a web view's storage when space is low, and a lost group link can't be
// looked up again. So keep a copy in the app's own storage and restore from it.
if (Capacitor.isNativePlatform()) {
  platform.persist = (key, value) =>
    void (value === null ? Preferences.remove({ key }) : Preferences.set({ key, value })).catch(console.error);
}

async function restore() {
  if (!Capacitor.isNativePlatform()) return;
  const { keys } = await Preferences.keys();
  for (const key of keys) {
    if (!key.startsWith("hanchu.") || localStorage.getItem(key) !== null) continue;
    const { value } = await Preferences.get({ key });
    if (value !== null) localStorage.setItem(key, value);
  }
}

function openLink(url: string) {
  const token = tokenFromLink(url);
  if (token) navigate(`/h/${token}`);
}

await restore().catch(console.error);
if (Capacitor.isNativePlatform()) {
  const launch = await App.getLaunchUrl().catch(() => undefined);
  if (launch?.url && location.pathname === "/") openLink(launch.url);
  void App.addListener("appUrlOpen", ({ url }) => openLink(url));
  if (Capacitor.getPlatform() === "android") {
    void App.addListener("backButton", () => {
      const parent = parentOf(location.pathname);
      if (parent) navigate(parent);
      else void App.exitApp();
    });
  }
}
createRoot(document.getElementById("root")!).render(<Screens />);
