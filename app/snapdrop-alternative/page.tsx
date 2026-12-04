import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("snapdrop-alternative");

export default function SnapdropAlternativePage() {
  return <SeoLandingView page={SEO_PAGES["snapdrop-alternative"]} />;
}
