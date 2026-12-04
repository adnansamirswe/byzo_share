import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("airdrop-for-windows");

export default function AirdropForWindowsPage() {
  return <SeoLandingView page={SEO_PAGES["airdrop-for-windows"]} />;
}
