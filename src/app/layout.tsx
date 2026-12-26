import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "حلال ستريت | Halal Street",
  description:
    "مسار عملي لتقسيم الدخل، وفحص أسهم البورصة المصرية، والزكاة والتطهير. بيانات إقفال 24 ديسمبر 2026.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
