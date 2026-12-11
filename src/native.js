// Android app glue: hardware back button, App Links (/r/<slug>), status bar, splash.
import { App } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";

export function initNative({ navigate, currentPath, closeTopSheet }) {
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: "#FAF8F4" }).catch(() => {});
  setTimeout(() => SplashScreen.hide().catch(() => {}), 150);

  App.addListener("backButton", () => {
    if (closeTopSheet()) return;
    const p = currentPath();
    if (p === "dashboard" || p === "dashboard/menu" || p === "") { App.minimizeApp().catch(() => App.exitApp()); return; }
    if (p.startsWith("dashboard/")) { navigate("dashboard/menu", { replace: true }); return; }
    if (history.length > 1) history.back(); else navigate("dashboard", { replace: true });
  });
  App.addListener("appUrlOpen", ({ url }) => {
    try {
      const u = new URL(url);
      const m = u.pathname.match(/\/r\/([^/]+)\/?$/);
      if (m) navigate(`r/${m[1]}${u.search}`);
    } catch {}
  });
}
