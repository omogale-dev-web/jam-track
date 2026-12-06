import type { Metadata, Viewport } from "next";
import { Splash } from "@/components/Splash";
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
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Repeat visits in the same session skip the opening before it can flash. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(sessionStorage.getItem('jt-splash'))document.documentElement.classList.add('no-splash')}catch(e){}" }} />
      </head>
      <body className="min-h-dvh font-sans">
        <Splash />
        {children}
      </body>
    </html>
  );
}
