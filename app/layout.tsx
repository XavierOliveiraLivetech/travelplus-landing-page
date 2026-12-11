import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { HistorySlideTransition } from "@/components/HistorySlideTransition";
import { InPageLinks } from "@/components/InPageLinks";

// Geist (same file as the Coming Soon page), self-hosted as a variable font.
const geist = localFont({
  src: "./fonts/Geist-VariableFont_wght.woff2",
  variable: "--font-geist",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "TravelPlus - Tecnologia para agências de viagens",
    template: "%s | TravelPlus",
  },
  description:
    "Tecnologia para agências de viagens: motor de pesquisa multi-operador, widget integrado no site da sua agência, orçamentos gerados automaticamente, reservas e gestão num só lugar.",
};

// viewport-fit=cover: on notched phones the page paints under the status bar
// instead of leaving an empty strip; headers pad themselves with
// env(safe-area-inset-top) so their content stays clear of it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Colour of the browser / status bar strip. White matches the solid
  // headers; the landing page's SiteHeader swaps it to the hero colour
  // while its header sits transparent on the hero.
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-scroll-behavior: Next turns off the CSS smooth scroll while it
    // positions a new page, so page changes jump instead of gliding.
    <html
      lang="pt-PT"
      className={geist.variable}
      data-scroll-behavior="smooth"
    >
      {/* Browser extensions (e.g. ColorZilla's cz-shortcut-listen) add attributes
          to <body> before hydration; ignore those mismatches on this element only. */}
      <body suppressHydrationWarning>
        <HistorySlideTransition />
        <InPageLinks />
        {children}
      </body>
    </html>
  );
}
