import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { Locale, MARKETING_COPY } from "../../../../data/marketingContent";

export default async function ImpactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const loc = locale as Locale;
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={loc}
      eyebrow={copy("MEASURABLE OUTCOMES", "मोजता येणारे परिणाम", "मापने योग्य परिणाम")}
      title={MARKETING_COPY[loc].impact.heading}
      summary={MARKETING_COPY[loc].impact.disclaimer}
      cards={MARKETING_COPY[loc].impact.metrics.map((m) => ({
        tag: copy("Impact Ledger", "परिणाम नोंदवही", "प्रभाव बही"),
        heading: m.name,
        body: m.basis,
      }))}
    />
  );
}
