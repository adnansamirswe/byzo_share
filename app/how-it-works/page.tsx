import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("how-it-works");

export default function HowItWorksPage() {
  return <SeoLandingView page={SEO_PAGES["how-it-works"]} />;
}
