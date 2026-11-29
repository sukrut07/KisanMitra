import { loadCatalog } from "../../../../lib/load-catalog";
import { isLocale, translated } from "../../../../lib/locales";
import { notFound } from "next/navigation";
import { MarketingSubpage } from "../../../../components/marketing/MarketingSubpage";
import { Locale } from "../../../../data/marketingContent";

export default async function TechnologyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await loadCatalog(locale);
  const copy = (en: string, mr: string, hi: string) => translated(locale, en, mr, hi);
  return (
    <MarketingSubpage
      initialLocale={locale as Locale}
      eyebrow={copy("ARCHITECTURE & AGRONOMY", "तंत्रज्ञान आणि कृषिशास्त्र", "तकनीक और कृषि विज्ञान")}
      title={copy("Deterministic science paired with grounded AI.", "शेतातील निर्णयांमागचे विज्ञान", "खेती के फैसलों के पीछे का विज्ञान")}
      summary={copy("KisanMitra separates deterministic FAO-56 water math, Open-Meteo weather integration, ONNX vision screening, and human expert verification behind strict authorization.", "हवामान, पाण्याची गरज, पानांची प्राथमिक तपासणी आणि तज्ज्ञांचे परीक्षण एकत्र पाहा.", "मौसम, पानी की ज़रूरत, पत्तियों की शुरुआती जाँच और विशेषज्ञ समीक्षा एक साथ देखें।")}
      cards={[
        { tag: copy("FAO-56", "FAO-56", "FAO-56"), heading: copy("Water Demand & Scenario Comparison", "पाण्याची गरज आणि पर्यायांची तुलना", "पानी की ज़रूरत और विकल्पों की तुलना"), body: copy("Calculates max(0, ET0 × Kc − effective rain) × area ÷ efficiency in Python with explicit stage coefficients and transparent assumptions.", "पिकाचा टप्पा, बाष्पोत्सर्जन, उपयुक्त पाऊस, क्षेत्र आणि सिंचन कार्यक्षमता यांवरून पाण्याची गरज मोजली जाते.", "फसल की अवस्था, वाष्पोत्सर्जन, प्रभावी बारिश, क्षेत्रफल और सिंचाई दक्षता से पानी की ज़रूरत निकाली जाती है।") },
        { tag: copy("Open-Meteo", "Open-Meteo", "Open-Meteo"), heading: copy("Climate-to-Action Engine", "हवामान बदलले तर कामांचे पुनर्नियोजन", "मौसम बदलने पर काम की समीक्षा"), body: copy("Stores 30-minute cached forecasts, flags stale data after 30m/24h, and reassesses pending field tasks when heavy rain or heat arrives.", "अंदाज ३० मिनिटांसाठी साठवला जातो. जोरदार पाऊस किंवा उष्णता अपेक्षित असल्यास नियोजित कामे पुन्हा तपासली जातात.", "पूर्वानुमान ३० मिनट के लिए सहेजा जाता है। भारी बारिश या गर्मी की संभावना पर तय कामों की समीक्षा होती है।") },
        { tag: copy("ONNX Runtime", "ONNX Runtime", "ONNX Runtime"), heading: copy("ConCaPlant Preliminary Triage", "पानांच्या फोटोंची प्राथमिक तपासणी", "पत्तियों की तस्वीरों की शुरुआती जाँच"), body: copy("Screens tomato, potato, and bell pepper photos after quality checks; unsupported crops or low confidence scores route directly to agronomists.", "टोमॅटो, बटाटा आणि ढोबळी मिरचीच्या फोटोंची तपासणी होते. इतर पिके किंवा संदिग्ध निष्कर्ष तज्ज्ञांकडे जातात.", "टमाटर, आलू और शिमला मिर्च की तस्वीरों की जाँच होती है। अन्य फसलें और अनिश्चित परिणाम विशेषज्ञ के पास जाते हैं।") },
        { tag: copy("LangGraph Pattern", "कृषी सहाय्यक", "कृषि सहायक"), heading: copy("Auditable Agent Harness", "सल्ल्याचा मागोवा", "सलाह का आधार देखें"), body: copy("Read-only tools query farm records, weather, soil cards, and curated ICAR/FAO/IMD passages without fabricating field measurements.", "सहाय्यक शेताच्या नोंदी, मृदा पत्रिका आणि ICAR, FAO व IMD चे संदर्भ वाचतो.", "सहायक खेत के रिकॉर्ड, मृदा कार्ड और ICAR, FAO व IMD के संदर्भ पढ़ता है।") },
      ]}
    />
  );
}
