import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JAM TRACK",
  description: "Private IIT JAM Mathematics examinations",
  robots: { index: false },
  appleWebApp: { capable: true, title: "JAM TRACK", statusBarStyle: "black" },
};
export const viewport: Viewport = { themeColor: "#111213", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
