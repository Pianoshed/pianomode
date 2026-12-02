import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope";
import "./globals.css";
import { Analytics } from "@/components/Analytics";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://mypianobuddy.com"),
  title: { default: "MyPianoBuddy", template: "%s · MyPianoBuddy" },
  description: "Learn, practice, play. A piano practice workspace: keyboard, lessons, MIDI and chord analysis.",
  applicationName: "MyPianoBuddy",
};

// Fill the phone edge to edge (including behind the notch, kept clear with safe-area padding) and
// never let the page be zoomed out wider than the screen.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F3EB" },
    { media: "(prefers-color-scheme: dark)", color: "#150929" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Per-request nonce from middleware.ts. Reading it makes pages render per request.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-fg antialiased">{children}
        <Analytics nonce={nonce} />
      </body>
    </html>
  );
}
