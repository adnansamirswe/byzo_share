import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("phone-to-pc-file-transfer");

export default function PhoneToPcPage() {
  return <SeoLandingView page={SEO_PAGES["phone-to-pc-file-transfer"]} />;
}
