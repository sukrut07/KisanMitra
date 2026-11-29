import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { Locale } from "../../../../data/marketingContent";

export default async function ForOrganizationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={locale as Locale}
      eyebrow={copy("KISANMITRA INTELLIGENCE", "संस्थांसाठी KisanMitra", "संगठनों के लिए KisanMitra")}
      title={copy("Coordinate FPOs and agronomists on verified farm state.", "शेतकरी संस्था आणि तज्ज्ञांचा समन्वय", "किसान संगठनों और विशेषज्ञों का समन्वय")}
      summary={copy("Organization-isolated desktop analytics powered by real PostgreSQL/SQLite records, live SSE updates, Haversine DBSCAN symptom clustering, and traceable AI runs.", "संस्थेच्या शेतांच्या अद्ययावत नोंदी, लक्षणांचे गट आणि सल्ल्याचा मागोवा एका कार्यक्षेत्रात पाहा.", "संगठन के खेतों के ताज़ा रिकॉर्ड, लक्षणों के समूह और सलाह का आधार एक कार्यक्षेत्र में देखें।")}
      cards={[
        { tag: copy("Organization Isolation", "प्रवेश नियंत्रण", "पहुँच नियंत्रण"), heading: copy("Scoped Expert Access", "संस्थेपुरता प्रवेश", "संगठन तक सीमित पहुँच"), body: copy("Experts access only farms registered in their organization, with optimistic concurrency protection on case reviews.", "तज्ज्ञ आपल्या संस्थेचीच शेते पाहतात. एकाच प्रकरणात समांतर बदल करताना आधीचा प्रतिसाद सुरक्षित राहतो.", "विशेषज्ञ अपने संगठन के ही खेत देखते हैं। एक मामले को एक साथ संपादित करते समय पिछला जवाब सुरक्षित रहता है।") },
        { tag: copy("Surveillance Ethics", "शेतकऱ्यांची संमती", "किसान की सहमति"), heading: copy("Consented Clustering Only", "परिसरातील लक्षणांचा अभ्यास", "क्षेत्र में लक्षणों का अध्ययन"), body: copy("DBSCAN clusters respect farmer surveillance consent flags and separate preliminary reports from verified findings.", "संमती दिलेल्या शेतांचीच निरीक्षणे गटांमध्ये घेतली जातात. प्राथमिक नोंदी आणि पडताळलेले निष्कर्ष स्वतंत्र दिसतात.", "सहमति देने वाले खेतों के अवलोकन ही समूह में शामिल होते हैं। शुरुआती रिपोर्ट और सत्यापित निष्कर्ष अलग दिखते हैं।") },
      ]}
    />
  );
}
