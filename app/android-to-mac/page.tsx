import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("android-to-mac");

export default function AndroidToMacPage() {
  return <SeoLandingView page={SEO_PAGES["android-to-mac"]} />;
}
