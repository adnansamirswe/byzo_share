import { SeoLandingView } from "@/components/marketing/seo-landing-view";
import { SEO_PAGES, buildSeoMetadata } from "@/lib/seo-pages";

export const metadata = buildSeoMetadata("send-large-files-free");

export default function SendLargeFilesPage() {
  return <SeoLandingView page={SEO_PAGES["send-large-files-free"]} />;
}
