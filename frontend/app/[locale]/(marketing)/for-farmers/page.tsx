import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { Locale } from "../../../../data/marketingContent";

export default async function ForFarmersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={locale as Locale}
      eyebrow={copy("KISANMITRA FARMER", "शेतकऱ्यांसाठी KisanMitra", "किसानों के लिए KisanMitra")}
      title={copy("Simple, fast, and built for low connectivity.", "कमी इंटरनेटमध्येही शेताची दैनंदिनी", "कमज़ोर इंटरनेट में भी खेत की डायरी")}
      summary={copy("Register your plot once, receive localized weather alerts, confirm Soil Health Card units, record voice diary notes, and speak directly with your FPO agronomist.", "शेत नोंदवा, स्थानिक हवामान पाहा, मृदा पत्रिकेतील एकके तपासा आणि कृषितज्ज्ञांना निरीक्षणे पाठवा.", "खेत दर्ज करें, स्थानीय मौसम देखें, मृदा कार्ड की इकाइयाँ जाँचें और कृषि विशेषज्ञ को अपने अवलोकन भेजें।")}
      cards={[
        { tag: copy("Offline Ready", "ऑफलाइन सुविधा", "ऑफ़लाइन सुविधा"), heading: copy("Works in Patchy Field Coverage", "शेतातून नोंद करा", "खेत से ही दर्ज करें"), body: copy("Approved advisories, stage calendars, and queued diary notes persist locally via Dexie IndexedDB and sync automatically.", "साठवलेला सल्ला वाचा. जोडणी परत आल्यावर दैनंदिनीतील प्रलंबित नोंदी पाठवल्या जातात.", "सहेजी गई सलाह पढ़ें। कनेक्शन लौटने पर डायरी की लंबित प्रविष्टियाँ भेजी जाती हैं।") },
        { tag: copy("Consent First", "तुमची पुष्टी", "आपकी पुष्टि"), heading: copy("Nothing Changes Silently", "साठवण्यापूर्वी तपासा", "सहेजने से पहले जाँचें"), body: copy("Voice transcripts, OCR soil readings, and calendar reschedules present editable previews for your explicit confirmation.", "बोललेला मजकूर आणि मृदा अहवालातून वाचलेली मोजमापे तपासून दुरुस्त करा.", "बोले गए शब्द और मिट्टी की रिपोर्ट से पढ़े गए माप जाँचें और सुधारें।") },
      ]}
    />
  );
}
