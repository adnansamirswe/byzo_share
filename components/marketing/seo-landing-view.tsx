import Link from "next/link";
import { ArrowRight, Radio, CheckCircle2, ChevronRight } from "lucide-react";
import { AnimatedTransferBeam } from "@/components/marketing/animated-transfer-beam";
import { SEO_PAGES, type SeoPageConfig } from "@/lib/seo-pages";
import { SITE_CONFIG } from "@/lib/site-config";

export function SeoLandingView({ page }: { page: SeoPageConfig }) {
  const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_CONFIG.name,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Web, Windows, macOS, Linux, iOS, Android",
    url: `${SITE_CONFIG.url}/${page.slug}`,
    description: page.description,
    isAccessibleForFree: true,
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

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link href="/" className="hover:text-foreground">
          {SITE_CONFIG.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-foreground">{page.title}</span>
      </nav>

      {/* Split Editorial + Live Beam Hero */}
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-accent">
            <Radio className="h-3 w-3" aria-hidden="true" />
            {page.eyebrow}
          </span>

          <h1 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-4xl">
            {page.headline}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {page.subheadline}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-sm font-semibold text-accent-foreground shadow-[0_6px_18px_-8px_var(--accent-glow)] transition-transform hover:brightness-105 active:scale-[0.97]"
            >
              Launch Live Radar
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/how-it-works"
              className="inline-flex h-12 items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-elevated px-4 text-sm font-medium text-foreground transition-colors hover:border-[var(--border-strong)]"
            >
              Read Architecture
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <AnimatedTransferBeam
            source={page.sourceDevice}
            target={page.targetDevice}
          />
        </div>
      </section>

      {/* Telemetry Highlights Strip */}
      <section
        aria-label="Key specifications"
        className="mt-10 grid gap-3 sm:grid-cols-3"
      >
        {page.highlights.map((item) => (
          <div
            key={item.label}
            className="glass-panel rounded-[var(--radius-lg)] p-4"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              {item.label}
            </p>
            <p className="mt-1 font-display text-xl font-bold text-foreground">
              {item.value}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {item.note}
            </p>
          </div>
        ))}
      </section>

      {/* Step-by-step workflow */}
      <section aria-labelledby="steps-heading" className="mt-14">
        <h2
          id="steps-heading"
          className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
        >
          How to transfer step by step
        </h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-3">
          {page.steps.map((step, idx) => (
            <li
              key={step.title}
              className="glass-panel flex flex-col rounded-[var(--radius-lg)] p-5"
            >
              <span className="tabular-telemetry inline-flex h-7 w-7 items-center justify-center rounded-full border border-accent/35 bg-accent-soft text-xs font-bold text-accent">
                0{idx + 1}
              </span>
              <h3 className="mt-3 font-display text-base font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ section */}
      <section aria-labelledby="faq-heading" className="mt-14">
        <h2
          id="faq-heading"
          className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
        >
          Common questions
        </h2>
        <div className="mt-5 divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface/65">
          {page.faqs.map((faq) => (
            <details key={faq.question} className="group p-5" open>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-sm font-semibold text-foreground sm:text-base">
                <span className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  {faq.question}
                </span>
              </summary>
              <p className="mt-2.5 pl-6 text-sm leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Related Guides */}
      <section aria-labelledby="related-heading" className="mt-14">
        <h2
          id="related-heading"
          className="font-display text-base font-semibold text-foreground"
        >
          Related guides
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {page.relatedSlugs.map((slug) => {
            const rel = SEO_PAGES[slug];
            if (!rel) return null;
            return (
              <Link
                key={slug}
                href={`/${slug}`}
                className="glass-panel group flex items-center justify-between rounded-[var(--radius-md)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <span className="font-display text-sm font-medium text-foreground">
                  {rel.title}
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
