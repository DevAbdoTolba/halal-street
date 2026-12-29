import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "دفتر",
    short_name: "دفتر",
    description: "سجّل رصيدك وشوف فلوسك اتغيّرت إزاي مع الوقت.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f1",
    theme_color: "#124f40",
    lang: "ar",
    dir: "rtl",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
