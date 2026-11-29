import { isLocale, translated } from "../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingLanding } from "../../components/marketing/MarketingLanding";
import { Locale } from "../../data/marketingContent";

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <MarketingLanding initialLocale={locale as Locale} />;
}
