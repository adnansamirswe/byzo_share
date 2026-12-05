import Link from "next/link";
import { ArrowRight, Smartphone, Laptop, HardDrive, Shield } from "lucide-react";
import { ShareWorkspace } from "@/components/share-workspace";
import { SITE_CONFIG } from "@/lib/site-config";

const softwareAppJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_CONFIG.name,
  alternateName: ["share.byzo.cc", "Byzo P2P File Share"],
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Web, Windows, macOS, Linux, iOS, Android",
  url: SITE_CONFIG.url,
  description: SITE_CONFIG.description,
  isAccessibleForFree: true,
  codeRepository: SITE_CONFIG.repoUrl,
  featureList: [
    "Local Wi-Fi automatic nearby device discovery",
    "Direct WebRTC peer-to-peer file and photo transfer",
    "6-digit room code, QR code, and link pairing across networks",
    "Simultaneous multi-device file and clipboard sharing",
    "No signup, no file size limit, zero server file storage",
  ],
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  author: {
    "@type": "Person",
    name: SITE_CONFIG.developer.name,
    url: SITE_CONFIG.developer.url,
  },
  publisher: {
    "@type": "Organization",
    name: SITE_CONFIG.organization.name,
    url: SITE_CONFIG.organization.url,
  },
};

const QUICK_GUIDES = [
  {
    href: "/phone-to-pc-file-transfer",
    title: "Phone to PC",
    summary: "Move photos and videos from iOS or Android to desktop over Wi-Fi.",
    icon: Smartphone,
  },
  {
    href: "/iphone-to-windows",
    title: "iPhone to Windows",
    summary: "AirDrop-style transfers from Safari on iPhone straight to Windows.",
    icon: Laptop,
  },
  {
    href: "/send-large-files-free",
    title: "Large Files",
    summary: "Stream multi-gigabyte files directly to disk without cloud caps.",
    icon: HardDrive,
  },
  {
    href: "/how-it-works",
    title: "How WebRTC Works",
    summary: "See how peer discovery, DTLS encryption, and NAT traversal work.",
    icon: Shield,
  },
] as const;

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareAppJsonLd) }}
      />

      <ShareWorkspace />

      {/* Below-the-fold static SEO navigation band */}
      <section
        aria-labelledby="guides-heading"
        className="mx-auto w-full max-w-5xl border-t border-border/60 px-4 py-10 sm:px-6"
      >
        <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h1
              id="guides-heading"
              className="font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl"
            >
              Direct Browser-to-Browser File Transfer
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Open on two devices, drop files on the radar, and stream straight
              to disk with zero signups or size limits.
            </p>
          </div>
          <Link
            href="/faq"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            Read FAQ
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_GUIDES.map((guide) => {
            const Icon = guide.icon;
            return (
              <Link
                key={guide.href}
                href={guide.href}
                className="group glass-panel flex flex-col justify-between rounded-[var(--radius-lg)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <Icon
                    className="h-4 w-4 text-accent"
                    aria-hidden="true"
                  />
                  <h2 className="mt-3 font-display text-sm font-semibold text-foreground">
                    {guide.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {guide.summary}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-accent">
                  Learn more
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
