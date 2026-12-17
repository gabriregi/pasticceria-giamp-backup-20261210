import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Inter, Josefin_Sans } from "next/font/google";
import { LangProvider } from "@/lib/i18n";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["SOFT", "opsz"],
});

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
/** Chalk hand-lettering, like the labels on the Instagram photos. */
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap" });
/** Thin geometric caps, close to the GIAMP logotype. */
const josefin = Josefin_Sans({ subsets: ["latin"], variable: "--font-josefin", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Pasticceria Giamp · Bra",
    template: "%s · Pasticceria Giamp",
  },
  icons: { icon: "/logo-giamp.png", apple: "/icon-512.png" },
  description:
    "Pasticceria artigianale a Bra: due Torte Gambero Rosso, colazioni, torte personalizzate e matrimoni. Ordina dal tavolo con il QR.",
  openGraph: {
    title: "Pasticceria Giamp · Bra",
    description: "Due Torte Gambero Rosso · Colazioni che valgono la sveglia · Torte personalizzate e matrimoni",
    images: ["/icon-512.png"],
    locale: "it_IT",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF7F2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={`${fraunces.variable} ${inter.variable} ${caveat.variable} ${josefin.variable}`}>
      <body>
        <LangProvider>{children}</LangProvider>
        <RegisterSW />
      </body>
    </html>
  );
}
