import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme";
import { I18nProvider } from "@/lib/i18n";
import { EffectsProvider } from "@/lib/effects";
import { AchievementsProvider } from "@/lib/achievements";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "PitchIQ — Floodlit Neon Cricket Intelligence",
  description:
    "Explore 19,109 cricketers, predict playing roles with CatBoost + TreeSHAP, face-off compare, build XIs on a 3D pitch, and scout pro lookalikes.",
  manifest: "/manifest.json",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#05070A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <I18nProvider>
            <EffectsProvider>
              <AchievementsProvider>
                <AppShell>{children}</AppShell>
              </AchievementsProvider>
            </EffectsProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
