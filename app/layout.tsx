import type { Metadata, Viewport } from "next";
import {
  Space_Grotesk,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from "next/font/google";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PageTransition } from "@/components/page-transition";
import { SITE_CONFIG } from "@/lib/site-config";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  title: {
    default: `${SITE_CONFIG.name} — Free P2P File Transfer Over Wi-Fi & Browser (No Signup)`,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description:
    "Send files, photos, and videos directly from phone to PC, iPhone to Windows, or Android to Mac in your browser. Free, open-source AirDrop and Snapdrop alternative with no file size limits or cloud uploads.",
  applicationName: SITE_CONFIG.name,
  authors: [
    { name: SITE_CONFIG.developer.name, url: SITE_CONFIG.developer.url },
    { name: SITE_CONFIG.organization.name, url: SITE_CONFIG.organization.url },
  ],
  creator: SITE_CONFIG.developer.name,
  publisher: SITE_CONFIG.organization.name,
  keywords: [
    "share files over wifi",
    "send files phone to pc without cable",
    "airdrop for windows",
    "snapdrop alternative",
    "pairdrop alternative",
    "transfer photos iphone to windows",
    "android to mac file transfer wirelessly",
    "send large files free no signup",
    "p2p file sharing browser",
    "webrtc file transfer",
    "local wifi file transfer",
    "open source file sharing",
    "byzo share",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_CONFIG.url,
    siteName: SITE_CONFIG.name,
    title: `${SITE_CONFIG.name} — Free P2P File Transfer Over Wi-Fi & Browser`,
    description:
      "Send files, photos, and videos directly between phone and PC in your browser. No signup, no cable, no file size limit.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_CONFIG.name} — Free P2P File Transfer in Your Browser`,
    description:
      "Send files directly from phone to PC, iPhone to Windows, or Android to Mac with no signup or cloud uploads.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#090c0c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="surface-ambient min-h-full flex flex-col bg-background text-foreground selection:bg-accent-soft selection:text-accent">
        <div className="noise-overlay" aria-hidden="true" />
        <Providers>
          <SiteHeader />
          <main className="relative z-10 flex flex-1 flex-col">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
