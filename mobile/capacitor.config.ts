import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // Permanent once the app is in a store: a different id would be a different app.
  appId: "app.vercel.hanchu",
  appName: "Hanchu",
  webDir: "dist",
  backgroundColor: "#ffffff",
  plugins: {
    // The app is always light, so the clock and battery icons have to stay dark.
    SystemBars: { insetsHandling: "native", initialViewportFitValueHint: "cover", style: "LIGHT" },
  },
};

export default config;
