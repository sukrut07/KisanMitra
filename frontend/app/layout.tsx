import {
  Cormorant_Garamond,
  Geist,
  Geist_Mono,
  Manrope,
  Noto_Sans_Devanagari,
} from "next/font/google";
import "./style.css";
import "./regional-fonts.css";

const editorial = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
  display: "swap",
});

const marketingBody = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-marketing-body",
  display: "swap",
});

const uiSans = Geist({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata = {
  title: "KisanMitra · Agricultural Intelligence Platform",
  description:
    "Multilingual climate decisions, crop screening, Soil Health Card verification, and farmer–expert collaboration.",
  icons: { icon: "/icon.svg", apple: "/icon192.png" },
  manifest: "/manifest.webmanifest",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const fontClasses = [
    editorial.variable,
    marketingBody.variable,
    uiSans.variable,
    mono.variable,
    devanagari.variable,
  ].join(" ");

  return (
    <html lang="en" className={fontClasses}>
      <body>{children}</body>
    </html>
  );
}
