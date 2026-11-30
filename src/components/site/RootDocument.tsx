import { Inter, JetBrains_Mono } from "next/font/google";
import type { Viewport } from "next";
import { ENTRY_BOOT_SCRIPT } from "@/lib/entry";
import type { Locale } from "@/lib/profile";
import "@/app/globals.css";

// next/font: auto-hospedadas (sin petición a Google en runtime), con preload y size-adjust contra el CLS.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], display: "swap" });

export const viewport: Viewport = { themeColor: "#05070d", colorScheme: "dark" };

/** <html> compartido por los dos layouts raíz: (en) → "/" y (es) → "/es". */
export function RootDocument({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    // data-entered lo pone ENTRY_BOOT_SCRIPT antes de hidratar → suppressHydrationWarning
    <html lang={locale} className={`${inter.variable} ${jetbrains.variable} h-full antialiased`} suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- es el <head> del layout raíz (App Router), no next/head */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: ENTRY_BOOT_SCRIPT }} />
        <noscript>
          <style>{"[data-cover]{display:none!important}"}</style>
        </noscript>
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
