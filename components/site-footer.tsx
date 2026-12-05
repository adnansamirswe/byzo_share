import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SEO_NAV_LINKS, SITE_CONFIG } from "@/lib/site-config";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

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
              <a
                href={SITE_CONFIG.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:border-accent/50 hover:text-accent"
              >
                <GitHubIcon className="h-3 w-3" />
                Open Source
              </a>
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
              </a>{" "}
              &middot;{" "}
              <a
                href={SITE_CONFIG.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-medium text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
              >
                GitHub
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
