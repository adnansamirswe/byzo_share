import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("faq");

export default function FaqPage() {
  return <SeoLandingView page={SEO_PAGES["faq"]} />;
}
