import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("iphone-to-windows");

export default function IphoneToWindowsPage() {
  return <SeoLandingView page={SEO_PAGES["iphone-to-windows"]} />;
}
