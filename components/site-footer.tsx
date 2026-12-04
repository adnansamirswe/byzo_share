import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SEO_NAV_LINKS, SITE_CONFIG } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-auto border-t border-border/70 bg-background/60 backdrop-blur-sm">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm space-y-2.5">
            <div className="flex items-center gap-2.5">
              <Image
                src="/logo.png"
                alt={SITE_CONFIG.name}
                width={106}
                height={28}
                className="h-6 w-auto object-contain"
              />
              <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Open Source
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Browser-to-browser file and clipboard transfer over encrypted
              WebRTC data channels. No accounts, no cloud uploads, no server
              storage.
            </p>
            <p className="pt-1 text-xs text-muted-foreground">
              An open-source project by{" "}
              <a
                href={SITE_CONFIG.organization.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
              >
                {SITE_CONFIG.organization.name}
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>{" "}
              &middot; Built by{" "}
              <a
                href={SITE_CONFIG.developer.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
              >
                {SITE_CONFIG.developer.name}
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-xs sm:grid-cols-4">
            {SEO_NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="py-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
