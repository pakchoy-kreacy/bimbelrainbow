import type { Metadata, Viewport } from "next";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "@fontsource/nunito/900.css";
import "./globals.css";
import { RegisterSW } from "@/components/register-sw";
import { InstallBanner } from "@/components/install-banner";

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
    <html lang="id">
      <body className="min-h-dvh">
        {children}
        <RegisterSW />
        <InstallBanner />
      </body>
    </html>
  );
}
