import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { cropCalendarLabels, MARKETING_COPY, CROP_EXPLORER_ITEMS, Locale } from "../../../../data/marketingContent";

export default async function CropsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const loc = locale as Locale;
  const labels = MARKETING_COPY[loc].explorer;
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={loc}
      eyebrow={copy("CROP INTELLIGENCE REGISTRY", "पीक माहिती", "फसल जानकारी")}
      title={copy("Eight supported crops, transparently scoped.", "आठ पिकांसाठी उपलब्ध सुविधा", "आठ फसलों के लिए उपलब्ध सुविधाएँ")}
      summary={copy("Vision-supported crops (Tomato, Potato, Bell pepper) leverage the pinned ConCaPlant MobileNetV3 ONNX checkpoint; advisory-only crops route observations straight to human agronomists.", "टोमॅटो, बटाटा आणि ढोबळी मिरचीसाठी फोटोंची प्राथमिक तपासणी उपलब्ध आहे. इतर पिकांची निरीक्षणे कृषितज्ज्ञांकडे जातात.", "टमाटर, आलू और शिमला मिर्च की तस्वीरों की शुरुआती जाँच उपलब्ध है। अन्य फसलों के अवलोकन कृषि विशेषज्ञ को भेजे जाते हैं।")}
      cards={CROP_EXPLORER_ITEMS.map((c) => ({
        tag: c.visionSupported ? labels.visionTag : labels.advisoryTag,
        heading: `${c.names[loc]} (${c.scientific})`,
        body: `${c.summary[loc]} ${labels.durationLabel}: ${cropCalendarLabels(c, loc).duration} · ${labels.seasonsLabel}: ${cropCalendarLabels(c, loc).seasons}.`,
      }))}
    />
  );
}
