import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

const title = "AlphaSwipe — Swipe signals. Trade the thesis.";
const description =
  "Swipe focused META, NVDA, AAPL, TSLA, BTC, ETH, BNB, and INJ signals, inspect earnings context, and trade Injective perpetuals.";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ||
    requestHeaders.get("host") ||
    "localhost:3000";
  const protocol =
    requestHeaders.get("x-forwarded-proto") ||
    (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  const socialImage = `${origin}/og.png`;

  return {
    title,
    description,
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
    },
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: socialImage, width: 1734, height: 907, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [socialImage],
    },
  };
}

/**
 * Applies the lobby's saved theme before first paint, so a light-theme visitor never
 * sees a dark flash. Mirrors useTheme + the storage key in features/home/hooks.
 */
const themeScript = `try{var t=JSON.parse(localStorage.getItem("alphaswipe.lobby.preferences.v1")||"{}").theme;if(t==="system")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The pre-paint script sets data-theme before hydration, so React must not flag it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
