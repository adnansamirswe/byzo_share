"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_CONFIG } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const TOP_LINKS = [
  { href: "/", label: "Radar" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/faq", label: "FAQ" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          aria-label={`${SITE_CONFIG.name} Home`}
          className="flex items-center rounded-md py-1 transition-transform active:scale-[0.97]"
        >
          <Image
            src="/logo.png"
            alt={SITE_CONFIG.name}
            width={136}
            height={36}
            priority
            className="h-8 w-auto object-contain"
          />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {TOP_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {pathname !== "/" && (
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-full bg-accent px-4 text-xs font-semibold text-accent-foreground transition-transform hover:brightness-105 active:scale-[0.97]"
            >
              Open Radar
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
