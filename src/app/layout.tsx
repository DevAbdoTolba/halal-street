import type { Metadata } from "next";
import { headers } from "next/headers";
import { Cairo } from "next/font/google";
import { AnalyticsRoot } from "@/components/AnalyticsRoot";
import { clientAnalyticsConfig } from "@/lib/analytics-providers";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "دفتر | Daftar",
  description: "الدفتر: دفتر فلوس شخصي. قسّم الدخل، تابع المحفظة، وافحص أسهم البورصة. بيانات إقفال 24 ديسمبر 2026.",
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
    <html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning>
      <head>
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
