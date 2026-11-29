import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { Locale } from "../../../../data/marketingContent";

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={locale as Locale}
      eyebrow={copy("RESPONSIBLE AI & GOVERNANCE", "जबाबदार कृत्रिम बुद्धिमत्ता", "जिम्मेदार कृत्रिम बुद्धिमत्ता")}
      title={copy("Built for agricultural trust.", "शेतीच्या सल्ल्यावर विश्वास कसा ठेवावा?", "खेती की सलाह पर भरोसा कैसे करें?")}
      summary={copy("KisanMitra never fabricates confidence percentages, soil nutrients, weather forecasts, or yield savings. Every automated screen documents its limitations and source provenance.", "सल्ल्यासोबत त्याचा स्रोत आणि मर्यादा दिल्या आहेत. मोजमाप किंवा अंदाज उपलब्ध नसल्यास तसे स्पष्ट दिसते.", "हर सलाह के साथ उसका स्रोत और उसकी सीमाएँ दी जाती हैं। माप या पूर्वानुमान उपलब्ध न होने पर यह साफ दिखता है।")}
      cards={[
        { tag: copy("Privacy & Security", "गोपनीयता", "गोपनीयता"), heading: copy("Private Farm Records", "शेताच्या खाजगी नोंदी", "खेत के निजी रिकॉर्ड"), body: copy("Uploaded crop images and soil documents require authenticated session cookies and are served with private, no-store headers.", "पिकांचे फोटो आणि मातीची कागदपत्रे फक्त अधिकृत खात्यातून पाहता येतात.", "फसल की तस्वीरें और मिट्टी के दस्तावेज़ केवल अधिकृत खाते से देखे जा सकते हैं।") },
        { tag: copy("Data Sources", "माहितीचे स्रोत", "जानकारी के स्रोत"), heading: copy("Open Scientific Provenance", "सल्ल्याचा आधार", "सलाह का आधार"), body: copy("Weather via Open-Meteo, evapotranspiration via FAO-56, agromet advisories via IMD, and crop knowledge via ICAR references.", "हवामानासाठी Open-Meteo, पाण्याच्या गणनेसाठी FAO-56 आणि कृषी माहितीसाठी IMD व ICAR चे संदर्भ वापरले जातात.", "मौसम के लिए Open-Meteo, पानी की गणना के लिए FAO-56 और कृषि जानकारी के लिए IMD व ICAR के संदर्भ लिए जाते हैं।") },
        { tag: copy("Accessibility", "सुलभ वापर", "सुगमता"), heading: copy("Zero WebGL Dependency", "साध्या ब्राउझरवरही प्रवेश", "साधारण ब्राउज़र में भी पहुँच"), body: copy("Core public information, navigation, and farmer workflows operate cleanly with reduced-motion and non-WebGL browsers.", "थ्रीडी दृश्ये बंद ठेवूनही माहिती वाचता येते आणि शेताची कामे नोंदवता येतात.", "थ्रीडी दृश्य बंद करके भी जानकारी पढ़ें और खेत के काम दर्ज करें।") },
        { tag: copy("Human in the Loop", "तज्ज्ञ परीक्षण", "विशेषज्ञ समीक्षा"), heading: copy("Mandatory Expert Escalation", "निरीक्षणाची पडताळणी", "अवलोकन की पुष्टि"), body: copy("Uncertain visual screenings and unverified symptom clusters remain provisional until an agronomist reviews them.", "अस्पष्ट फोटो किंवा परिसरातील समान लक्षणांची कृषितज्ज्ञ तपासणी करतात.", "अस्पष्ट तस्वीरों और आसपास के खेतों में मिले समान लक्षणों की कृषि विशेषज्ञ जाँच करते हैं।") },
      ]}
    />
  );
}
