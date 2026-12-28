import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SKRIP_BROWSER_LAMA } from "@/lib/browser-lama";
import { RegisterSW } from "@/components/register-sw";
import { InstallBanner } from "@/components/install-banner";

const nunito = localFont({ src: "./font/nunito.woff2", weight: "200 1000", variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  robots: { index: false, follow: false }, // halaman masuk memuat nama anak, jangan masuk Google
  title: "Rainbow Kids",
  description: "Pantau perkembangan belajar anak di Bimba Rainbow Kids.",
  applicationName: "Rainbow Kids",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Rainbow Kids", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#2f6bf0", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={nunito.variable}>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: SKRIP_BROWSER_LAMA }} />
        {children}
        <RegisterSW />
        <InstallBanner />
      </body>
    </html>
  );
}
