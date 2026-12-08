import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/dm-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Signal Inbox",
  description: "Signal over noise: AI digests, work deadlines and a spoken briefing for your inbox.",
};

// Runs before first paint so a returning visitor never sees a flash of the wrong theme.
const themeScript = `try{if(localStorage.getItem('si-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
