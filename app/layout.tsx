import type { Metadata, Viewport } from "next";
import {
  Caveat,
  Galada,
  Hind_Siliguri,
  Inter,
  Kalam,
  Noto_Serif_Bengali,
  Playfair_Display,
} from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { LangProvider } from "@/lib/i18n";
import { siteOrigin } from "@/lib/site";
import "./globals.css";

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif-bengali",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

/** Bangla handwriting for letter bodies. */
const galada = Galada({
  subsets: ["bengali", "latin"],
  weight: ["400"],
  variable: "--font-galada",
  display: "swap",
});

/** English handwriting for letter bodies. */
const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-caveat",
  display: "swap",
});

/** Notebook-style handwriting (ruled / airmail / yellow note papers). */
const kalam = Kalam({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  variable: "--font-kalam",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  alternates: { canonical: "/" },
  title: {
    default: "Letter Share · হৃদয়ের ডাকঘর",
    template: "%s · Letter Share",
  },
  description:
    "কিছু কথা চিঠিতেই সুন্দর। মনের কথা লিখুন, প্রিয় মানুষের কাছে পৌঁছে দিন।",
  applicationName: "Letter Share",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { url: "/android-chrome-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/android-chrome-512x512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Letter Share · হৃদয়ের ডাকঘর",
    description: "কিছু কথা চিঠিতেই সুন্দর।",
    type: "website",
    url: "/",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#8F1B24",
};

const fontVariables = [
  notoSerifBengali.variable,
  hindSiliguri.variable,
  playfair.variable,
  inter.variable,
  galada.variable,
  caveat.variable,
  kalam.variable,
].join(" ");

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" className={fontVariables} suppressHydrationWarning>
      <body>
        <LangProvider>
          <AppShell>{children}</AppShell>
        </LangProvider>
      </body>
    </html>
  );
}
