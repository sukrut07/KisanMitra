import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { Locale } from "../../../../data/marketingContent";

export default async function FeaturesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={locale as Locale}
      eyebrow={copy("PLATFORM CAPABILITIES", "सुविधा", "सुविधाएँ")}
      title={copy("Sixteen connected modules on one Farm Digital Twin.", "शेताची सर्व माहिती एकत्र", "खेत की सारी जानकारी एक जगह")}
      summary={copy("Every voice diary entry, soil card confirmation, weather snapshot, and crop scan updates the shared farm state across mobile and desktop.", "दैनंदिनी, पडताळलेली मृदा पत्रिका, हवामान आणि पीक निरीक्षणे मोबाईल व संगणकावर पाहा.", "डायरी, सत्यापित मृदा कार्ड, मौसम और फसल के अवलोकन मोबाइल व कंप्यूटर पर देखें।")}
      cards={[
        { tag: copy("Mobile PWA", "मोबाईल ॲप", "मोबाइल ऐप"), heading: copy("Offline Diary, Scanner & Soil OCR", "दैनंदिनी, पीक तपासणी आणि मृदा पत्रिका", "डायरी, फसल की जाँच और मृदा कार्ड"), body: copy("IndexedDB queues diary entries and crop scans offline with idempotency keys, plus PDF/image Soil Health Card verification.", "इंटरनेट नसताना दैनंदिनीत लिहा. जोडणी मिळाल्यावर नोंदी पाठवा आणि मृदा अहवालातील मोजमाप तपासा.", "इंटरनेट के बिना डायरी लिखें। कनेक्शन मिलने पर प्रविष्टियाँ भेजें और मिट्टी की रिपोर्ट के माप जाँचें।") },
        { tag: copy("Multilingual Voice", "आवाज", "आवाज़"), heading: copy("Marathi, Hindi & English", "मराठी, हिंदी आणि इंग्रजी", "मराठी, हिंदी और अंग्रेज़ी"), body: copy("BHASHINI backend speech adapter with runtime Web Speech API fallback and editable transcripts before saving.", "उपलब्ध आवाज सेवेद्वारे बोला. मजकूर तपासून दुरुस्त केल्यावरच नोंद साठवा.", "उपलब्ध वाणी सेवा से बोलें। लिखे गए शब्दों को जाँचकर सुधारें और फिर सहेजें।") },
        { tag: copy("FPO Intelligence", "शेतकरी उत्पादक संस्था", "किसान उत्पादक संगठन"), heading: copy("14-Module Desktop Workspace", "तज्ज्ञांचे कार्यक्षेत्र", "विशेषज्ञों का कार्यक्षेत्र"), body: copy("Regional Leaflet map, Haversine DBSCAN symptom clusters, FAO-56 simulator, and split expert case triage.", "शेतांचा नकाशा, समान लक्षणांचे गट, पाण्याचे नियोजन आणि तपासणीसाठी आलेली प्रकरणे पाहा.", "खेतों का नक्शा, समान लक्षणों के समूह, पानी की योजना और समीक्षा के लिए आए मामले देखें।") },
        { tag: copy("Responsible AI", "जबाबदार वापर", "जिम्मेदार उपयोग"), heading: copy("Zero Fabricated Predictions", "सल्ल्याच्या मर्यादा", "सलाह की सीमाएँ"), body: copy("Explicit provider-unavailable and model-unavailable states, source URLs, timestamps, and mandatory expert escalation.", "माहितीचा स्रोत, तारीख आणि अनुपलब्ध सेवा दिसतात. संदिग्ध निष्कर्ष तज्ज्ञांकडे जातात.", "जानकारी का स्रोत, तारीख और अनुपलब्ध सेवाएँ दिखती हैं। अनिश्चित परिणाम विशेषज्ञ के पास जाते हैं।") },
      ]}
    />
  );
}
