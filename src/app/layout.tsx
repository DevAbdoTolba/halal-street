import type { Metadata } from "next";
import { startupGuard } from "@/lib/startup";
import { headers } from "next/headers";
import "@fontsource-variable/cairo";
import "@fontsource-variable/dm-sans";
import { AnalyticsRoot } from "@/components/AnalyticsRoot";
import { clientAnalyticsConfig } from "@/lib/analytics-providers";
import "./globals.css";
import "./notebook.css";
import "./journey.css";
import "./training.css";
import "./adventure.css";
import "./flow.css";
import "./practice.css";
import "./discovery.css";

export const metadata: Metadata = {
  title: "دفتر | Daftar",
  description: "احسب فلوسك تكفّيك كام يوم، سجّل تقدّمك واتعلّم الاستثمار الحلال بتجارب بالجنيه المصري.",
  applicationName: "دفتر",
  appleWebApp: {
    title: "دفتر",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const host = (await headers()).get("host") ?? undefined;
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: startupGuard }} />
        <meta property="og:title" content="دفتر" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        {children}
        <AnalyticsRoot config={clientAnalyticsConfig(process.env, host)} />
      </body>
    </html>
  );
}
