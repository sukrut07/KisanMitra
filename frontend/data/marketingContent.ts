import { regionalLocales, translated, type CoreLocale, type Locale } from "../lib/locales";
export type { Locale } from "../lib/locales";


export interface CropExplorerItem {
  id: string;
  scientific: string;
  family: string;
  image: string;
  visionSupported: boolean;
  durationDays: number;
  seasons: string[];
  names: Record<Locale, string>;
  stages: Record<Locale, string>;
  modules: Record<Locale, string[]>;
  summary: Record<Locale, string>;
}


export function cropCalendarLabels(item: CropExplorerItem, locale: Locale) {
  const names: Record<string, Record<CoreLocale, string>> = {
    Kharif: { en: "Kharif", mr: "खरीप", hi: "खरीफ" },
    "Late Kharif": { en: "Late Kharif", mr: "उशिरा खरीप", hi: "पछेती खरीफ" },
    Rabi: { en: "Rabi", mr: "रब्बी", hi: "रबी" },
    Summer: { en: "Summer", mr: "उन्हाळा", hi: "ग्रीष्म" },
  };
  return {
    duration: new Intl.NumberFormat(locale, { style: "unit", unit: "day", unitDisplay: "long" }).format(item.durationDays),
    seasons: item.seasons.map(season => translated(locale, season, names[season]?.mr, names[season]?.hi)).join(" · "),
  };
}

const cropSources = [
  {
    id: "tomato",
    scientific: "Solanum lycopersicum",
    family: "Solanaceae",
    image: "/tomato.jpg",
    visionSupported: true,
    durationDays: 115,
    seasons: ["Kharif", "Rabi", "Summer"],
    names: { en: "Tomato", mr: "टोमॅटो", hi: "टमाटर" },
    stages: {
      en: "Nursery · Vegetative · Flowering · Fruit Set · Harvest",
      mr: "रोपवाटिका · वाढ · फुलोरा · फळधारणा · काढणी",
      hi: "नर्सरी · वानस्पतिक · फूल · फल बनना · कटाई",
    },
    modules: {
      en: ["ONNX Leaf Screening", "FAO-56 Water Budget", "Stage Calendar", "Expert Review"],
      mr: ["ONNX पान तपासणी", "FAO-56 पाणी नियोजन", "टप्पा दिनदर्शिका", "तज्ज्ञ परीक्षण"],
      hi: ["ONNX पत्ती जाँच", "FAO-56 जल योजना", "चरण कैलेंडर", "विशेषज्ञ समीक्षा"],
    },
    summary: {
      en: "Supported by the ConCaPlant 10-class tomato foliar screening checkpoint, FAO-56 stage coefficients, and expert case review.",
      mr: "टोमॅटोच्या पानांच्या तपासणी मॉडेलसह FAO-56 पाणी नियोजन आणि तज्ज्ञांचा थेट सल्ला उपलब्ध आहे.",
      hi: "टमाटर की पत्ती जाँच मॉडल, FAO-56 फसल गुणांक और विशेषज्ञ समीक्षा द्वारा समर्थित।",
    },
  },
  {
    id: "potato",
    scientific: "Solanum tuberosum",
    family: "Solanaceae",
    image: "/crops/potato.svg",
    visionSupported: true,
    durationDays: 105,
    seasons: ["Rabi"],
    names: { en: "Potato", mr: "बटाटा", hi: "आलू" },
    stages: {
      en: "Sprout · Vegetative · Tuber Initiation · Bulking · Maturity",
      mr: "उगवण · वाढ · कंद निर्मिती · कंद वाढ · पक्वता",
      hi: "अंकुरण · वानस्पतिक · कंद बनना · कंद विकास · परिपक्वता",
    },
    modules: {
      en: ["ONNX Blight Triage", "Humidity Watch", "FAO-56 Water Budget", "Rotation Break"],
      mr: ["ONNX करपा तपासणी", "आर्द्रता सतर्कता", "FAO-56 पाणी नियोजन", "पीक फेरपालट"],
      hi: ["ONNX झुलसा जाँच", "आर्द्रता चेतावनी", "FAO-56 जल योजना", "फसल चक्र"],
    },
    summary: {
      en: "Supported for preliminary Early and Late Blight foliar screening alongside humidity-aware irrigation scheduling.",
      mr: "लवकर व उशिरा करपा रोगाच्या प्राथमिक तपासणीसाठी आणि आर्द्रतेनुसार सिंचनासाठी उपयुक्त.",
      hi: "अगेती और पछेती झुलसा की प्रारंभिक पत्ती जाँच तथा आर्द्रता-आधारित सिंचाई समय के लिए समर्थित।",
    },
  },
  {
    id: "pepper",
    scientific: "Capsicum annuum",
    family: "Solanaceae",
    image: "/crops/pepper.svg",
    visionSupported: true,
    durationDays: 120,
    seasons: ["Kharif", "Rabi", "Summer"],
    names: { en: "Bell pepper", mr: "ढोबळी मिरची", hi: "शिमला मिर्च" },
    stages: {
      en: "Transplant · Branching · Flowering · Fruit Growth · Harvest",
      mr: "लागवड · फांद्या वाढ · फुलोरा · फळ वाढ · तोडणी",
      hi: "रोपाई · शाखाएँ · फूल · फल वृद्धि · तुड़ाई",
    },
    modules: {
      en: ["ONNX Bacterial Spot Screen", "Drip Irrigation Math", "Soil pH Check", "Expert Triage"],
      mr: ["ONNX ठिपके तपासणी", "ठिबक पाणी गणित", "माती pH तपासणी", "तज्ज्ञ मार्गदर्शन"],
      hi: ["ONNX जीवाणु धब्बा जाँच", "ड्रिप जल गणित", "मृदा pH जाँच", "विशेषज्ञ सलाह"],
    },
    summary: {
      en: "Includes preliminary bacterial spot foliar screening, pH envelope monitoring, and moisture scheduling.",
      mr: "पानांवरील ठिपक्यांची प्राथमिक तपासणी, pH नोंद आणि सिंचन नियोजनाची सुविधा.",
      hi: "पत्ती पर जीवाणु धब्बे की प्रारंभिक जाँच, मृदा pH निगरानी और सिंचाई मार्गदर्शन सहित।",
    },
  },
  {
    id: "onion",
    scientific: "Allium cepa",
    family: "Amaryllidaceae",
    image: "/onion.jpg",
    visionSupported: false,
    durationDays: 120,
    seasons: ["Kharif", "Late Kharif", "Rabi"],
    names: { en: "Onion", mr: "कांदा", hi: "प्याज" },
    stages: {
      en: "Establishment · Leaf Growth · Bulb Initiation · Bulb Maturity",
      mr: "स्थापना · पात वाढ · कांदा पोसणे · मान मोडणे",
      hi: "स्थापना · पत्ती वृद्धि · कंद बनना · परिपक्वता",
    },
    modules: {
      en: ["Advisory & Expert Routing", "FAO-56 Water Budget", "Rain Drainage Alerts", "Farm Diary"],
      mr: ["तज्ज्ञ सल्ला व नोंद", "FAO-56 पाणी नियोजन", "अवकाळी पाऊस सूचना", "शेत दैनंदिनी"],
      hi: ["विशेषज्ञ समीक्षा रूटिंग", "FAO-56 जल योजना", "असमय वर्षा अलर्ट", "खेत डायरी"],
    },
    summary: {
      en: "Advisory-supported crop: uploaded photographs route directly to human agronomists while rainfall and irrigation alerts manage bulb drainage.",
      mr: "सल्ला-आधारित पीक: अपलोड केलेले फोटो थेट तज्ज्ञांकडे जातात आणि पावसाचे अलर्ट कांदा पिकाचे संरक्षण करतात.",
      hi: "सलाह-समर्थित फसल: अपलोड की गई तस्वीरें सीधे विशेषज्ञ के पास जाती हैं और वर्षा अलर्ट जल निकासी में मदद करते हैं।",
    },
  },
  {
    id: "soybean",
    scientific: "Glycine max",
    family: "Fabaceae",
    image: "/soybean.jpg",
    visionSupported: false,
    durationDays: 105,
    seasons: ["Kharif"],
    names: { en: "Soybean", mr: "सोयाबीन", hi: "सोयाबीन" },
    stages: {
      en: "Emergence · Vegetative · Flowering · Pod Fill · Maturity",
      mr: "उगवण · शाखीय वाढ · फुलोरा · शेंगा भरणे · पक्वता",
      hi: "उभार · वानस्पतिक · फूल · फली भराव · परिपक्वता",
    },
    modules: {
      en: ["Advisory & Expert Routing", "Dry-Spell Alerts", "Legume Rotation", "Voice Diary"],
      mr: ["तज्ज्ञ सल्ला व नोंद", "कोरडवाहू ताण सूचना", "द्विदल फेरपालट", "आवाज दैनंदिनी"],
      hi: ["विशेषज्ञ सलाह रूटिंग", "सूखा अवधि अलर्ट", "दलहनी चक्र", "वॉइस डायरी"],
    },
    summary: {
      en: "Advisory-supported Kharif oilseed tracked with dated field notes, dry-spell reassessment, and nitrogen-fixing rotation guidance.",
      mr: "तारीखवार नोंदी, पावसातील खंडाची सूचना आणि जमिनीची सुपीकता वाढवणाऱ्या पीक फेरपालटीसाठी उपयुक्त.",
      hi: "दिनांकित खेत नोट्स, सूखा अंतराल चेतावनी और नाइट्रोजन स्थिरीकरण फसल चक्र मार्गदर्शन के साथ समर्थित।",
    },
  },
  {
    id: "wheat",
    scientific: "Triticum aestivum",
    family: "Poaceae",
    image: "/crops/wheat.svg",
    visionSupported: false,
    durationDays: 120,
    seasons: ["Rabi"],
    names: { en: "Wheat", mr: "गहू", hi: "गेहूँ" },
    stages: {
      en: "Crown Root · Tillering · Booting · Grain Fill · Harvest",
      mr: "मुकुट मुळे · फुटवे · पोटरी · दाणे भरणे · कापणी",
      hi: "शिखर जड़ · कल्ले · बाली · दाना भराव · कटाई",
    },
    modules: {
      en: ["Advisory & Expert Routing", "Heat-Stress Watch", "FAO-56 Water Budget", "Soil Card"],
      mr: ["तज्ज्ञ सल्ला व नोंद", "उष्णता लाट सूचना", "FAO-56 पाणी नियोजन", "मृदा पत्रिका"],
      hi: ["विशेषज्ञ रूटिंग", "लू व ताप चेतावनी", "FAO-56 जल योजना", "मृदा कार्ड"],
    },
    summary: {
      en: "Advisory-supported Rabi cereal combining crown-root stage timing, heat-watch alerts, and Soil Health Card confirmation.",
      mr: "रब्बी हंगामातील पिकासाठी उष्णतेचे अलर्ट, वाढीचे टप्पे आणि मृदा आरोग्य पत्रिका एकत्र पाहता येते.",
      hi: "रबी गेहूँ के लिए तापीय तनाव अलर्ट, क्रांतिक सिंचाई अवस्था और मृदा स्वास्थ्य कार्ड सत्यापन शामिल।",
    },
  },
  {
    id: "rice",
    scientific: "Oryza sativa",
    family: "Poaceae",
    image: "/crops/rice.svg",
    visionSupported: false,
    durationDays: 130,
    seasons: ["Kharif"],
    names: { en: "Rice", mr: "भात", hi: "धान" },
    stages: {
      en: "Transplant · Tillering · Panicle Initiation · Heading · Ripening",
      mr: "लागवड · फुटवे · लोंबी अवस्था · फुलोरा · पक्वता",
      hi: "रोपाई · कल्ले · बाली बनना · पुष्पन · पकना",
    },
    modules: {
      en: ["Advisory & Expert Routing", "Rainfall Forecast", "Knowledge Library", "Expert Queue"],
      mr: ["तज्ज्ञ सल्ला व नोंद", "पाऊस अंदाज", "कृषी ज्ञान संग्रह", "तज्ज्ञ संपर्क"],
      hi: ["विशेषज्ञ रूटिंग", "वर्षा पूर्वानुमान", "कृषि ज्ञानकोश", "विशेषज्ञ सहायता"],
    },
    summary: {
      en: "Advisory-supported paddy workflow tracking monsoon precipitation windows, field observations, and human expert review.",
      mr: "पावसाळ्यातील पाणी पातळी, शेतातील नोंदी आणि तज्ज्ञांचा प्रतिसाद एकत्र जोडणारे नियोजन.",
      hi: "मानसून वर्षा की स्थिति, खेत की टिप्पणियों और विशेषज्ञ मार्गदर्शन को एक साथ जोड़ता है।",
    },
  },
  {
    id: "maize",
    scientific: "Zea mays",
    family: "Poaceae",
    image: "/crops/maize.svg",
    visionSupported: false,
    durationDays: 110,
    seasons: ["Kharif", "Rabi"],
    names: { en: "Maize", mr: "मका", hi: "मक्का" },
    stages: {
      en: "Emergence · Knee-High · Tasseling · Silking · Maturity",
      mr: "उगवण · गुडघा उंची · तुरा · कणीस भरणे · पक्वता",
      hi: "उभार · घुटने की ऊँचाई · मंजरी · भुट्टा भराव · परिपक्वता",
    },
    modules: {
      en: ["Advisory & Expert Routing", "FAO-56 Water Budget", "Pest Scouting", "Rotation Planner"],
      mr: ["तज्ज्ञ सल्ला व नोंद", "FAO-56 पाणी नियोजन", "कीड निरीक्षण", "पीक फेरपालट"],
      hi: ["विशेषज्ञ रूटिंग", "FAO-56 जल योजना", "कीट निगरानी", "फसल चक्र योजना"],
    },
    summary: {
      en: "Advisory-supported cereal tracking moisture-sensitive tasseling/silking windows and cereal-legume rotation sequences.",
      mr: "तुरा आणि कणीस भरण्याच्या टप्प्यातील पाण्याची गरज व फेरपालट नियोजनासाठी उपयुक्त.",
      hi: "मंजरी और दाना भराव अवस्थाओं में जल माँग और फसल चक्र नियोजन के लिए समर्थित।",
    },
  },
];

const primaryCopy: Record<
  CoreLocale,
  {
    nav: {
      home: string;
      technology: string;
      crops: string;
      forFarmers: string;
      forOrgs: string;
      about: string;
      openFarmer: string;
      dashboard: string;
      menu: string;
    };
    hero: {
      location: string;
      coords: string;
      headlinePrefix: string;
      headlineEm: string;
      subcopy: string;
      exploreCta: string;
      farmerCta: string;
      dashboardLink: string;
      specimenFig: string;
      specimenTitle: string;
      specimenSub: string;
      scrollLabel: string;
    };
    soil: {
      eyebrow: string;
      heading: string;
      disclaimer: string;
      layers: { title: string; code: string; desc: string }[];
    };
    climate: {
      eyebrow: string;
      heading: string;
      lead: string;
      dryLabel: string;
      rainLabel: string;
      educationalNote: string;
      liveBtn: string;
      liveLoading: string;
      liveError: string;
      cards: { label: string; value: string }[];
    };
    vision: {
      eyebrow: string;
      heading: string;
      lead: string;
      previewBadge: string;
      steps: { title: string; detail: string }[];
      cta: string;
    };
    explorer: {
      eyebrow: string;
      heading: string;
      visionTag: string;
      advisoryTag: string;
      seasonsLabel: string;
      durationLabel: string;
      stagesLabel: string;
      modulesLabel: string;
    };
    twin: {
      eyebrow: string;
      heading: string;
      badge: string;
      items: { label: string; value: string; source: string }[];
    };
    mobile: {
      eyebrow: string;
      heading: string;
      lead: string;
      cta: string;
      screens: { lang: string; title: string; body: string; action: string }[];
    };
    dashboard: {
      eyebrow: string;
      heading: string;
      lead: string;
      workflow: string[];
      badge: string;
      openCta: string;
    };
    impact: {
      eyebrow: string;
      heading: string;
      disclaimer: string;
      metrics: { name: string; basis: string }[];
    };
    knowledge: {
      eyebrow: string;
      heading: string;
      articles: { title: string; org: string; date: string; crop: string; url: string; summary: string }[];
    };
    footer: {
      heading: string;
      openFarmer: string;
      openDashboard: string;
      forOrgs: string;
      note: string;
      links: { label: string; href: string }[];
    };
  }
> = {
  en: {
    nav: {
      home: "Home",
      technology: "Our Technology",
      crops: "Crop Intelligence",
      forFarmers: "For Farmers",
      forOrgs: "For Organizations",
      about: "About",
      openFarmer: "Farmer workspace",
      dashboard: "Dashboard",
      menu: "Menu",
    },
    hero: {
      location: "Maharashtra · India",
      coords: "18°31′ N  73°51′ E",
      headlinePrefix: "Better decisions begin with ",
      headlineEm: "understanding your farm.",
      subcopy:
        "Localized weather intelligence, deterministic water planning, preliminary crop screening, and direct human expert review in Marathi, Hindi, and English.",
      exploreCta: "Explore KisanMitra",
      farmerCta: "Open Farmer App",
      dashboardLink: "Access Intelligence Dashboard",
      specimenFig: "FIG. 01",
      specimenTitle: "Living Field Specimen",
      specimenSub: "Interactive Soil & Canopy Cross-Section",
      scrollLabel: "Scroll to explore",
    },
    soil: {
      eyebrow: "01 / BENEATH THE SURFACE",
      heading: "Every field tells a different story.",
      disclaimer:
        "Illustrative anatomical cross-section. Verified Soil Health Card measurements (with printed lab units) are stored per authorized farm.",
      layers: [
        {
          title: "Crop canopy",
          code: "STRATA 01",
          desc: "Leaves are the earliest surface to capture discoloration, pest pressure, and water-deficit curl for multi-angle observation.",
        },
        {
          title: "Root zone",
          code: "STRATA 02",
          desc: "Effective root depth governs how much rainfall or drip irrigation remains accessible between dry spells.",
        },
        {
          title: "Soil structure",
          code: "STRATA 03",
          desc: "A reviewed soil card records the verified measurements and printed units specific to your plot without silent conversions.",
        },
        {
          title: "Moisture availability",
          code: "STRATA 04",
          desc: "Dynamic water balance reconciles FAO-56 crop evapotranspiration against farmer-logged irrigation and effective rain.",
        },
        {
          title: "Organic matter",
          code: "STRATA 05",
          desc: "Organic carbon and pH trends from confirmed lab reports guide cautious crop rotation and legume breaks.",
        },
        {
          title: "Environmental exposure",
          code: "STRATA 06",
          desc: "Grid-level forecast shifts trigger calendar reassessment whenever adverse heat or rainfall approaches.",
        },
      ],
    },
    climate: {
      eyebrow: "02 / CLIMATE-TO-ACTION INTELLIGENCE",
      heading: "Weather data is only useful when it leads to better decisions.",
      lead: "When new forecasts arrive, KisanMitra pairs gridded Open-Meteo data with your crop growth stage and recent irrigation logs to reassess pending field tasks.",
      dryLabel: "Dry Window Simulation",
      rainLabel: "Monsoon Rain Simulation",
      educationalNote: "Educational 3D weather transition — not live sensor telemetry.",
      liveBtn: "Load live Open-Meteo preview (Pune)",
      liveLoading: "Retrieving Open-Meteo…",
      liveError: "Live weather provider unavailable right now.",
      cards: [
        { label: "Weather Forecast", value: "7-day Open-Meteo ET₀, rain & wind" },
        { label: "Growth Stage", value: "Computed from sowing date & Kc" },
        { label: "Field Activity", value: "Irrigation & scouting calendar" },
        { label: "Environmental Risk", value: "Heavy rain or >38 °C watch" },
        { label: "Action Window", value: "Auto-rescheduled with audit reason" },
        { label: "Forecast Uncertainty", value: "Stale cache flagged after 30 min" },
      ],
    },
    vision: {
      eyebrow: "03 / MULTIMODAL CROP SCREENING",
      heading: "See what the crop is telling you.",
      lead: "Farmers upload close-up leaf, whole-plant, and surrounding-field images alongside voice notes. Screening checks image quality first, runs the active ONNX graph where supported, and always routes to an agronomist.",
      previewBadge: "Product workflow preview · Never fabricates field diagnoses",
      steps: [
        {
          title: "1. Multi-Angle Capture & Quality Gate",
          detail: "Accepts leaf close-up, whole plant, stem/fruit, and field context while stripping EXIF metadata and checking contrast.",
        },
        {
          title: "2. Crop-Scoped Preliminary Triage",
          detail: "Runs ConCaPlant MobileNetV3 ONNX on tomato, potato, and bell pepper; unsupported crops route straight to human review.",
        },
        {
          title: "3. Expert Verification & Localized Reply",
          detail: "Agronomists inspect original images, weather history, and confirmed soil cards before replying in the farmer's language.",
        },
      ],
      cta: "Try Crop Scanner in Farmer App",
    },
    explorer: {
      eyebrow: "04 / RADIAL CROP EXPLORER",
      heading: "Supported crops, transparently scoped.",
      visionTag: "Vision Screening + Advisory",
      advisoryTag: "Advisory + Expert Review",
      seasonsLabel: "Seasons",
      durationLabel: "Cycle length",
      stagesLabel: "Growth stages",
      modulesLabel: "Active intelligence modules",
    },
    twin: {
      eyebrow: "05 / PERSISTENT FARM DIGITAL TWIN",
      heading: "One living farm state across every tool.",
      badge: "Illustrative Maharashtra Farm Profile (Demo View)",
      items: [
        { label: "Crop & Variety", value: "Tomato · Arka Rakshak", source: "Planting cycle" },
        { label: "Growth Stage", value: "Vegetative (Day 28 · Kc 0.85)", source: "FAO-56 deterministic stage" },
        { label: "Recent Irrigation", value: "Logged via Marathi voice diary", source: "Idempotent farmer record" },
        { label: "Soil Health Card", value: "Confirmed pH & N with lab units", source: "Verified report" },
        { label: "Weather Reassessment", value: "Irrigation review shifted post-rain", source: "Open-Meteo + Climate Engine" },
        { label: "Expert Case", value: "Lower-leaf check reviewed in Marathi", source: "FPO Agronomist" },
      ],
    },
    mobile: {
      eyebrow: "06 / FARMER PWA",
      heading: "Agricultural intelligence, in the language you understand.",
      lead: "Built as an offline-resilient mobile web app with Dexie IndexedDB queues, large outdoor touch targets, Soil Health Card OCR confirmation, and voice dictation.",
      cta: "Launch Farmer PWA",
      screens: [
        {
          lang: "मराठी · MR",
          title: "शेत दैनंदिनी आणि हवामान सल्ला",
          body: "“मी आज शेताला पाणी दिले” — आवाजातून नोंद करा, तपासून साठवा आणि ऑफलाइन सल्ला पहा.",
          action: "आवाजातून नोंदवा",
        },
        {
          lang: "हिन्दी · HI",
          title: "फसल जाँच और विशेषज्ञ जवाब",
          body: "पत्ती और पूरे पौधे की तस्वीर भेजें, प्रारंभिक जाँच और विशेषज्ञ की सलाह अपनी भाषा में सुनें।",
          action: "विशेषज्ञ समीक्षा माँगें",
        },
        {
          lang: "English · EN",
          title: "FAO-56 Water & Soil Card Check",
          body: "Compare rainfall scenarios against verified crop coefficients and review lab units before saving.",
          action: "Compare Water Scenarios",
        },
      ],
    },
    dashboard: {
      eyebrow: "07 / DESKTOP INTELLIGENCE",
      heading: "From individual farms to regional intelligence.",
      lead: "Agricultural experts and FPO coordinators monitor farm networks, Haversine DBSCAN symptom clusters, Soil Intelligence, deterministic water simulators, and grounded AI agent traces.",
      workflow: [
        "Farmer captures image",
        "KisanMitra screens observation",
        "Expert reviews case",
        "Farmer receives localized guidance",
      ],
      badge: "Live backend workflows · Zero marketing 3D bloat",
      openCta: "Open Intelligence Dashboard",
    },
    impact: {
      eyebrow: "08 / MEASURABLE OUTCOMES FRAMEWORK",
      heading: "Built to measure real impact—never invent it.",
      disclaimer:
        "Public pages display the verification methodology rather than fabricated farmer counts or unverified yield percentages. Live organization counts appear inside the authenticated dashboard.",
      metrics: [
        { name: "Water-Demand Delta", basis: "Estimated FAO-56 demand vs farmer-logged irrigation litres" },
        { name: "Advisory Comprehension", basis: "Farmer read receipts and audio playback completion" },
        { name: "Activity Completion", basis: "Completed vs rescheduled crop-stage field tasks" },
        { name: "Expert Turnaround", basis: "Median duration from observation upload to reviewed reply" },
        { name: "Input Savings Ledger", basis: "Separately classified as estimated, reported, or field-verified" },
        { name: "Cluster Verification", basis: "Ratio of preliminary symptom clusters reviewed by experts" },
      ],
    },
    knowledge: {
      eyebrow: "09 / AGRICULTURAL KNOWLEDGE & RESEARCH",
      heading: "Grounded in open agronomy standards.",
      articles: [
        {
          title: "FAO Irrigation and Drainage Paper 56",
          org: "Food and Agriculture Organization (FAO)",
          date: "Reference Standard",
          crop: "All crops",
          url: "https://www.fao.org/4/X0490E/x0490e00.htm",
          summary: "Defines reference evapotranspiration (ET₀) and crop coefficients (Kc) powering KisanMitra's deterministic water planner.",
        },
        {
          title: "IMD Agrometeorological Advisory Services",
          org: "India Meteorological Department",
          date: "Ongoing Reference",
          crop: "Regional forecasts",
          url: "https://imdagrimet.gov.in/",
          summary: "Guides weather-window risk communication and rainfall-aware rescheduling of agricultural sprays and irrigation.",
        },
        {
          title: "ICAR Crop & Soil Health Stewardship",
          org: "Indian Council of Agricultural Research",
          date: "Ongoing Reference",
          crop: "Tomato · Onion · Soybean · Cereals",
          url: "https://icar.org.in/",
          summary: "Provides the botanical rotation and Soil Health Card unit-preservation guardrails embedded in the knowledge catalog.",
        },
      ],
    },
    footer: {
      heading: "Understand your farm. Grow with confidence.",
      openFarmer: "Access Farmer App",
      openDashboard: "Access Intelligence Dashboard",
      forOrgs: "For Organizations",
      note: "KisanMitra is an open-architecture decision-support platform. Preliminary vision screening and weather models support—never replace—qualified local agronomy advice.",
      links: [
        { label: "Our Technology", href: "/en/technology" },
        { label: "Crop Intelligence", href: "/en/crops" },
        { label: "Features", href: "/en/features" },
        { label: "Impact", href: "/en/impact" },
        { label: "About & Responsible AI", href: "/en/about" },
      ],
    },
  },
  mr: {
    nav: {
      home: "मुख्यपृष्ठ",
      technology: "आमचे तंत्रज्ञान",
      crops: "पीक माहिती",
      forFarmers: "शेतकऱ्यांसाठी",
      forOrgs: "संस्थांसाठी",
      about: "आमच्याविषयी",
      openFarmer: "किसान कार्यक्षेत्र",
      dashboard: "डॅशबोर्ड",
      menu: "मेनू",
    },
    hero: {
      location: "महाराष्ट्र · भारत",
      coords: "18°31′ N  73°51′ E",
      headlinePrefix: "योग्य निर्णयांची सुरुवात ",
      headlineEm: "शेत समजून घेण्यापासून.",
      subcopy:
        "स्थानिक हवामान अंदाज, पाणी नियोजन गणित, प्राथमिक पीक तपासणी आणि तज्ज्ञांचा थेट सल्ला — मराठी, हिंदी आणि इंग्रजीत.",
      exploreCta: "किसानमित्र पहा",
      farmerCta: "शेतकरी अ‍ॅप उघडा",
      dashboardLink: "तज्ज्ञ डॅशबोर्ड उघडा",
      specimenFig: "आकृती ०१",
      specimenTitle: "शेताचा जिवंत नमुना",
      specimenSub: "माती आणि पिकांचा त्रिमितीय छेद",
      scrollLabel: "पुढे पहा",
    },
    soil: {
      eyebrow: "०१ / पृष्ठभागाखाली",
      heading: "प्रत्येक शेताची कथा वेगळी.",
      disclaimer:
        "हे केवळ शैक्षणिक त्रिमितीय दृश्य आहे. तपासलेल्या मृदा आरोग्य पत्रिकेतील मोजमापे अधिकृत खात्यात जतन होतात.",
      layers: [
        { title: "पिकाचा पर्णसंभार", code: "स्तर ०१", desc: "पानांवरील रंग बदल आणि डाग बहुकोनीय छायाचित्रांतून नोंदवले जातात." },
        { title: "मुळांचा भाग", code: "स्तर ०२", desc: "मुळांची खोली पावसाचे पाणी आणि ठिबक ओलावा साठवण्याची क्षमता ठरवते." },
        { title: "मातीची रचना", code: "स्तर ०३", desc: "तपासलेल्या मृदा पत्रिकेतील मूळ मोजमापे व एकके अचूकपणे जतन होतात." },
        { title: "ओलावा उपलब्धता", code: "स्तर ०४", desc: "FAO-56 पाणी गरज आणि शेतकऱ्यांनी नोंदवलेले सिंचन यांची तुलना." },
        { title: "सेंद्रिय कर्ब", code: "स्तर ०५", desc: "मृदा अहवालातील सेंद्रिय कर्ब व pH नुसार पीक फेरपालट नियोजन." },
        { title: "हवामान प्रभाव", code: "स्तर ०६", desc: "पाऊस किंवा उष्णतेचा नवा अंदाज येताच कामांची दिनदर्शिका अद्ययावत होते." },
      ],
    },
    climate: {
      eyebrow: "०२ / हवामान ते कृती",
      heading: "हवामानाचा अंदाज योग्य कामात बदलला तरच उपयुक्त.",
      lead: "नवीन अंदाज येताच पिकाची वाढीची अवस्था आणि अलीकडच्या सिंचन नोंदी तपासून कामे पुन्हा तपासली जातात.",
      dryLabel: "कोरडे हवामान दृश्य",
      rainLabel: "पावसाचे दृश्य",
      educationalNote: "शैक्षणिक हवामान दृश्य — प्रत्यक्ष सेन्सर मापन नाही.",
      liveBtn: "ताजा Open-Meteo अंदाज पहा (पुणे)",
      liveLoading: "अंदाज मिळवत आहे…",
      liveError: "सध्या हवामान सेवा उपलब्ध नाही.",
      cards: [
        { label: "हवामान अंदाज", value: "७ दिवसांचा Open-Meteo पाऊस व ET₀" },
        { label: "वाढीचा टप्पा", value: "पेरणी तारखेवरून अचूक गणना" },
        { label: "शेतातील काम", value: "सिंचन व पीक पाहणी दिनदर्शिका" },
        { label: "हवामान धोका", value: "जास्त पाऊस किंवा >३८ °C सूचना" },
        { label: "योग्य वेळ", value: "कारणासह तारीख बदल सुविधा" },
        { label: "अनिश्चितता", value: "३० मिनिटांनंतर जुना अंदाज दर्शवला जातो" },
      ],
    },
    vision: {
      eyebrow: "०३ / बहु-छायाचित्र तपासणी",
      heading: "पीक काय सांगते आहे ते पहा.",
      lead: "पानांचा जवळचा फोटो, संपूर्ण रोप आणि परिसराचा फोटो अपलोड करा. उपलब्ध मॉडेल प्राथमिक तपासणी करते आणि प्रत्येक प्रकरण तज्ज्ञांकडे पाठवले जाते.",
      previewBadge: "कार्यप्रणाली झलक · बनावट रोगनिदान दाखवले जात नाही",
      steps: [
        { title: "१. बहु-कोनीय फोटो व गुणवत्ता तपासणी", detail: "स्पष्ट प्रकाश व कॉन्ट्रास्ट तपासून EXIF माहिती काढून फोटो जतन होतात." },
        { title: "२. पीक-आधारित प्राथमिक तपासणी", detail: "टोमॅटो, बटाटा आणि ढोबळी मिरचीसाठी ConCaPlant ONNX तपासणी; इतर पिके थेट तज्ज्ञांकडे." },
        { title: "३. तज्ज्ञ पडताळणी व मराठी उत्तर", detail: "कृषी तज्ज्ञ हवामान व मृदा नोंदी पाहून मराठीत मार्गदर्शन पाठवतात." },
      ],
      cta: "शेतकरी अ‍ॅपमध्ये स्कॅनर वापरा",
    },
    explorer: {
      eyebrow: "०४ / वर्तुळाकार पीक शोध",
      heading: "प्रत्येक पिकासाठी स्पष्ट कार्यक्षेत्र.",
      visionTag: "फोटो तपासणी + सल्ला",
      advisoryTag: "सल्ला + तज्ज्ञ परीक्षण",
      seasonsLabel: "हंगाम",
      durationLabel: "कालावधी",
      stagesLabel: "वाढीचे टप्पे",
      modulesLabel: "उपलब्ध साधने",
    },
    twin: {
      eyebrow: "०५ / डिजिटल शेत स्थिती",
      heading: "एकाच शेताची संपूर्ण अद्ययावत नोंद.",
      badge: "उदाहरणादाखल महाराष्ट्र शेत नमुना",
      items: [
        { label: "पीक आणि वाण", value: "टोमॅटो · अर्का रक्षक", source: "लागवड नोंद" },
        { label: "वाढीचा टप्पा", value: "शाखीय वाढ (दिवस २८ · Kc ०.८५)", source: "FAO-56 गणना" },
        { label: "अलीकडील सिंचन", value: "मराठी आवाज दैनंदिनीतून नोंदवले", source: "शेतकरी नोंद" },
        { label: "मृदा आरोग्य पत्रिका", value: "मूळ एककांसह pH व N जतन", source: "तपासलेला अहवाल" },
        { label: "हवामान पुनर्विचार", value: "पावसामुळे सिंचन तपासणी पुढे ढकलली", source: "Open-Meteo" },
        { label: "तज्ज्ञ प्रकरण", value: "खालच्या पानांवरील निरीक्षणाचे उत्तर", source: "कृषी तज्ज्ञ" },
      ],
    },
    mobile: {
      eyebrow: "०६ / शेतकरी मोबाईल अ‍ॅप",
      heading: "तुमच्या भाषेत बोलणारे कृषी तंत्रज्ञान.",
      lead: "कमी नेटवर्कमध्येही चालणारे PWA अ‍ॅप — ऑफलाइन नोंद, मृदा कार्ड OCR पडताळणी आणि मराठी आवाज दैनंदिनी.",
      cta: "मोबाईल अ‍ॅप उघडा",
      screens: [
        { lang: "मराठी · MR", title: "शेत दैनंदिनी आणि हवामान सल्ला", body: "“मी आज शेताला पाणी दिले” — आवाजातून नोंद करा आणि तपासून साठवा.", action: "आवाजातून नोंदवा" },
        { lang: "हिन्दी · HI", title: "फसल जाँच और विशेषज्ञ जवाब", body: "पत्ती की तस्वीर भेजें और अपनी भाषा में सलाह सुनें।", action: "समीक्षा माँगें" },
        { lang: "English · EN", title: "FAO-56 Water & Soil Check", body: "Compare rainfall scenarios against verified crop coefficients.", action: "Compare Scenarios" },
      ],
    },
    dashboard: {
      eyebrow: "०७ / तज्ज्ञ व संस्था डॅशबोर्ड",
      heading: "एका शेतापासून प्रादेशिक कृषी निरीक्षणापर्यंत.",
      lead: "FPO आणि तज्ज्ञांसाठी नकाशे, DBSCAN लक्षणे क्लस्टर, पाणी सिम्युलेटर आणि AI नोंदींचे संपूर्ण विश्लेषण.",
      workflow: ["शेतकरी फोटो पाठवतात", "प्राथमिक तपासणी होते", "तज्ज्ञ अहवाल पाहतात", "मराठीत सल्ला मिळतो"],
      badge: "थेट डेटाबेस डॅशबोर्ड",
      openCta: "तज्ज्ञ डॅशबोर्ड उघडा",
    },
    impact: {
      eyebrow: "०८ / मोजण्यायोग्य परिणाम",
      heading: "खऱ्या नोंदींवर आधारित परिणाम — अंदाजे आकडे नाहीत.",
      disclaimer: "सार्वजनिक पृष्ठावर बनावट आकडे दाखवले जात नाहीत. वास्तविक संख्या केवळ अधिकृत संस्था डॅशबोर्डमध्ये दिसतात.",
      metrics: [
        { name: "पाणी मागणी तफावत", basis: "FAO-56 गरज विरुद्ध प्रत्यक्ष सिंचन नोंदी" },
        { name: "सल्ला समज व वाचन", basis: "शेतकरी वाचन व ऑडिओ ऐकण्याच्या नोंदी" },
        { name: "काम पूर्णत्व दर", basis: "पूर्ण केलेली विरुद्ध पुढे ढकललेली कामे" },
        { name: "तज्ज्ञ प्रतिसाद वेळ", basis: "फोटो अपलोड ते तज्ज्ञ उत्तरापर्यंतचा कालावधी" },
        { name: "निविष्ठा बचत नोंद", basis: "अंदाजित, नोंदवलेली आणि तपासलेली बचत वेगळी" },
        { name: "प्रादेशिक क्लस्टर पडताळणी", basis: "तज्ज्ञांनी तपासलेल्या क्लस्टर्सचे प्रमाण" },
      ],
    },
    knowledge: {
      eyebrow: "०९ / कृषी ज्ञान व संशोधन",
      heading: "प्रमाणित कृषी संदर्भांवर आधारित.",
      articles: [
        { title: "FAO सिंचन व जलनियोजन ५६", org: "FAO", date: "प्रमाणित संदर्भ", crop: "सर्व पिके", url: "https://www.fao.org/4/X0490E/x0490e00.htm", summary: "बाष्पोत्सर्जन आणि पीक गुणांक गणित." },
        { title: "IMD कृषी हवामान सल्ला सेवा", org: "IMD Agromet", date: "अद्ययावत संदर्भ", crop: "प्रादेशिक हवामान", url: "https://imdagrimet.gov.in/", summary: "हवामानानुसार फवारणी व सिंचन वेळापत्रक." },
        { title: "ICAR पीक आणि मृदा आरोग्य मार्गदर्शन", org: "ICAR", date: "अद्ययावत संदर्भ", crop: "टोमॅटो · कांदा · सोयाबीन", url: "https://icar.org.in/", summary: "पीक फेरपालट आणि माती तपासणी नियम." },
      ],
    },
    footer: {
      heading: "शेत समजून घ्या. आत्मविश्वासाने वाढवा.",
      openFarmer: "शेतकरी कार्यक्षेत्र उघडा",
      openDashboard: "तज्ज्ञ डॅशबोर्ड",
      forOrgs: "संस्थांसाठी",
      note: "किसानमित्र निर्णय-सहाय्य प्रणाली आहे; कोणत्याही रासायनिक उपचारापूर्वी तज्ज्ञांचा सल्ला आवश्यक आहे.",
      links: [
        { label: "तंत्रज्ञान", href: "/mr/technology" },
        { label: "पीक माहिती", href: "/mr/crops" },
        { label: "वैशिष्ट्ये", href: "/mr/features" },
        { label: "परिणाम", href: "/mr/impact" },
        { label: "जबाबदार AI", href: "/mr/about" },
      ],
    },
  },
  hi: {
    nav: {
      home: "मुखपृष्ठ",
      technology: "हमारी तकनीक",
      crops: "फसल जानकारी",
      forFarmers: "किसानों के लिए",
      forOrgs: "संस्थाओं के लिए",
      about: "हमारे बारे में",
      openFarmer: "किसान कार्यक्षेत्र",
      dashboard: "डैशबोर्ड",
      menu: "मेनू",
    },
    hero: {
      location: "महाराष्ट्र · भारत",
      coords: "18°31′ N  73°51′ E",
      headlinePrefix: "बेहतर फ़ैसलों की शुरुआत ",
      headlineEm: "अपने खेत को समझने से।",
      subcopy:
        "स्थानीय मौसम पूर्वानुमान, सिंचाई जल गणित, प्रारंभिक फसल जाँच और विशेषज्ञ की सीधी सलाह — मराठी, हिन्दी और अंग्रेज़ी में।",
      exploreCta: "किसानमित्र देखें",
      farmerCta: "किसान ऐप खोलें",
      dashboardLink: "विशेषज्ञ डैशबोर्ड खोलें",
      specimenFig: "चित्र 01",
      specimenTitle: "जीवंत खेत का नमूना",
      specimenSub: "मिट्टी और फसल की त्रिमितीय परतें",
      scrollLabel: "आगे देखें",
    },
    soil: {
      eyebrow: "01 / सतह के नीचे",
      heading: "हर खेत की अपनी कहानी।",
      disclaimer:
        "यह एक शैक्षिक त्रिमितीय दृश्य है। सत्यापित मृदा स्वास्थ्य कार्ड के मान और इकाइयाँ आपके सुरक्षित खाते में दर्ज रहती हैं।",
      layers: [
        { title: "फसल की पत्तियाँ", code: "परत 01", desc: "पत्तियों का रंग व धब्बे बहु-कोणीय तस्वीरों के माध्यम से दर्ज किए जाते हैं।" },
        { title: "जड़ क्षेत्र", code: "परत 02", desc: "जड़ों की गहराई यह तय करती है कि बारिश या ड्रिप की नमी कब तक उपयोगी रहेगी।" },
        { title: "मिट्टी की संरचना", code: "परत 03", desc: "सत्यापित मृदा कार्ड की माप और मूल इकाइयों को बिना बदले सहेजा जाता है।" },
        { title: "नमी उपलब्धता", code: "परत 04", desc: "FAO-56 जल आवश्यकता और किसान द्वारा दर्ज सिंचाई की तुलना।" },
        { title: "जैविक कार्बन", code: "परत 05", desc: "पुष्ट मृदा रिपोर्ट से pH और जैविक कार्बन के आधार पर फसल चक्र सलाह।" },
        { title: "मौसम प्रभाव", code: "परत 06", desc: "नया मौसम पूर्वानुमान आते ही खेत के कार्य कैलेंडर की पुनः जाँच होती है।" },
      ],
    },
    climate: {
      eyebrow: "02 / मौसम से सही कार्य",
      heading: "मौसम का डेटा तभी उपयोगी है जब वह सही निर्णय दे।",
      lead: "नया पूर्वानुमान आने पर किसानमित्र फसल की अवस्था और पिछली सिंचाई के अनुसार लंबित कार्यों का पुनः मूल्यांकन करता है।",
      dryLabel: "शुष्क मौसम दृश्य",
      rainLabel: "वर्षा मौसम दृश्य",
      educationalNote: "शैक्षिक मौसम दृश्य — यह लाइव सेंसर माप नहीं है।",
      liveBtn: "लाइव Open-Meteo पूर्वानुमान देखें (पुणे)",
      liveLoading: "डेटा प्राप्त हो रहा है…",
      liveError: "मौसम सेवा अभी उपलब्ध नहीं है।",
      cards: [
        { label: "मौसम पूर्वानुमान", value: "7-दिवसीय Open-Meteo वर्षा व ET₀" },
        { label: "फसल अवस्था", value: "बुवाई तिथि और Kc से गणना" },
        { label: "खेत का कार्य", value: "सिंचाई व निरीक्षण कैलेंडर" },
        { label: "जोखिम चेतावनी", value: "तेज बारिश या >38 °C अलर्ट" },
        { label: "कार्य समय", value: "स्पष्ट कारण सहित पुनः निर्धारण" },
        { label: "अनिश्चितता", value: "30 मिनट बाद कैश्ड स्थिति दर्शाता है" },
      ],
    },
    vision: {
      eyebrow: "03 / बहु-चित्र फसल जाँच",
      heading: "फसल जो संकेत दे रही है उसे समझें।",
      lead: "पत्ती का क्लोज़-अप, पूरा पौधा और खेत की तस्वीर भेजें। सिस्टम गुणवत्ता जाँचकर समर्थित फसलों पर प्रारंभिक स्क्रीनिंग करता है और हर मामला विशेषज्ञ के पास जाता है।",
      previewBadge: "कार्यप्रणाली झलक · कोई नकली निदान नहीं",
      steps: [
        { title: "1. बहु-कोणीय तस्वीर व गुणवत्ता जाँच", detail: "EXIF मेटाडेटा हटाकर स्पष्टता की जाँच की जाती है।" },
        { title: "2. फसल-आधारित प्रारंभिक स्क्रीनिंग", detail: "टमाटर, आलू व शिमला मिर्च पर ONNX मॉडल; अन्य फसलें सीधे विशेषज्ञ को।" },
        { title: "3. विशेषज्ञ सत्यापन व स्थानीय जवाब", detail: "विशेषज्ञ मौसम और मृदा रिकॉर्ड देखकर किसान की भाषा में सलाह देते हैं।" },
      ],
      cta: "किसान ऐप में स्कैनर खोलें",
    },
    explorer: {
      eyebrow: "04 / गोलाकार फसल अन्वेषक",
      heading: "समर्थित फसलों का पारदर्शी दायरा।",
      visionTag: "फोटो जाँच + सलाह",
      advisoryTag: "सलाह + विशेषज्ञ समीक्षा",
      seasonsLabel: "मौसम",
      durationLabel: "फसल अवधि",
      stagesLabel: "विकास चरण",
      modulesLabel: "उपलब्ध मॉड्यूल",
    },
    twin: {
      eyebrow: "05 / डिजिटल खेत स्थिति",
      heading: "एक खेत की पूरी जीवंत स्थिति।",
      badge: "उदाहरण महाराष्ट्र खेत प्रोफ़ाइल",
      items: [
        { label: "फसल व किस्म", value: "टमाटर · अर्का रक्षक", source: "बुवाई चक्र" },
        { label: "विकास अवस्था", value: "वानस्पतिक (दिन 28 · Kc 0.85)", source: "FAO-56 गणना" },
        { label: "हाल की सिंचाई", value: "बोलकर डायरी में दर्ज", source: "किसान रिकॉर्ड" },
        { label: "मृदा स्वास्थ्य कार्ड", value: "मूल इकाइयों सहित सत्यापित pH व N", source: "पुष्ट रिपोर्ट" },
        { label: "मौसम पुनः आकलन", value: "बारिश के बाद सिंचाई जाँच खिसकाई गई", source: "Open-Meteo" },
        { label: "विशेषज्ञ मामला", value: "निचली पत्तियों पर सलाह भेजी गई", source: "कृषि विशेषज्ञ" },
      ],
    },
    mobile: {
      eyebrow: "06 / किसान मोबाइल PWA",
      heading: "कृषि बुद्धिमत्ता, आपकी अपनी भाषा में।",
      lead: "कम नेटवर्क में भी चलने वाला मोबाइल ऐप — ऑफलाइन डायरी कतार, मृदा कार्ड OCR सत्यापन और आवाज़ आधारित सहायता।",
      cta: "मोबाइल ऐप खोलें",
      screens: [
        { lang: "मराठी · MR", title: "शेत दैनंदिनी आणि हवामान", body: "“मी आज शेताला पाणी दिले” — आवाजातून नोंद करा.", action: "आवाजातून नोंदवा" },
        { lang: "हिन्दी · HI", title: "फसल जाँच और विशेषज्ञ जवाब", body: "“आज खेत में सिंचाई की” — बोलकर दर्ज करें और अपनी भाषा में सलाह सुनें।", action: "बोलकर दर्ज करें" },
        { lang: "English · EN", title: "FAO-56 Water & Soil Check", body: "Compare rainfall scenarios against verified crop coefficients.", action: "Compare Scenarios" },
      ],
    },
    dashboard: {
      eyebrow: "07 / विशेषज्ञ व संस्था डैशबोर्ड",
      heading: "एक खेत से क्षेत्रीय निगरानी तक।",
      lead: "विशेषज्ञ और FPO टीमें खेत नेटवर्क, DBSCAN रोग क्लस्टर, मृदा डेटा, सिंचाई सिम्युलेटर और AI एजेंट ट्रेस देख सकती हैं।",
      workflow: ["किसान तस्वीर भेजते हैं", "प्रारंभिक जाँच होती है", "विशेषज्ञ समीक्षा करते हैं", "किसान को स्थानीय सलाह मिलती है"],
      badge: "लाइव डेटाबेस डैशबोर्ड",
      openCta: "विशेषज्ञ डैशबोर्ड खोलें",
    },
    impact: {
      eyebrow: "08 / मापने योग्य प्रभाव ढाँचा",
      heading: "वास्तविक परिणाम मापने के लिए निर्मित।",
      disclaimer: "सार्वजनिक पृष्ठ पर कोई काल्पनिक संख्या या उपज का झूठा दावा नहीं दिखाया जाता। वास्तविक आंकड़े डैशबोर्ड में दिखते हैं।",
      metrics: [
        { name: "जल-माँग अंतर", basis: "FAO-56 आवश्यकता बनाम दर्ज सिंचाई लीटर" },
        { name: "सलाह समझ", basis: "पढ़ी गई और सुनी गई सलाह की संख्या" },
        { name: "कार्य पूर्णता", basis: "समय पर पूर्ण व पुनः निर्धारित खेत कार्य" },
        { name: "विशेषज्ञ प्रतिक्रिया समय", basis: "फोटो अपलोड से विशेषज्ञ उत्तर तक का समय" },
        { name: "लागत बचत बही", basis: "अनुमानित, किसान-दर्ज और सत्यापित बचत अलग-अलग" },
        { name: "क्लस्टर सत्यापन", basis: "विशेषज्ञों द्वारा जाँचे गए लक्षण समूह" },
      ],
    },
    knowledge: {
      eyebrow: "09 / कृषि ज्ञान और शोध",
      heading: "प्रमाणित कृषि मानकों पर आधारित।",
      articles: [
        { title: "FAO सिंचाई व जल निकासी 56", org: "FAO", date: "मानक संदर्भ", crop: "सभी फसलें", url: "https://www.fao.org/4/X0490E/x0490e00.htm", summary: "वाष्पोत्सर्जन और फसल गुणांक की वैज्ञानिक विधि।" },
        { title: "IMD कृषि मौसम सलाह सेवा", org: "IMD Agromet", date: "नियमित संदर्भ", crop: "क्षेत्रीय मौसम", url: "https://imdagrimet.gov.in/", summary: "वर्षा व तापमान के अनुसार सिंचाई और छिड़काव मार्गदर्शन।" },
        { title: "ICAR फसल एवं मृदा स्वास्थ्य", org: "ICAR", date: "नियमित संदर्भ", crop: "टमाटर · प्याज · सोयाबीन", url: "https://icar.org.in/", summary: "मृदा परीक्षण इकाइयों और फसल चक्र के सिद्धांत।" },
      ],
    },
    footer: {
      heading: "अपने खेत को समझें। विश्वास के साथ उगाएँ।",
      openFarmer: "किसान ऐप शुरू करें",
      openDashboard: "विशेषज्ञ डैशबोर्ड",
      forOrgs: "संस्थाओं के लिए",
      note: "किसानमित्र एक निर्णय-सहायता मंच है; किसी भी उपचार से पहले स्थानीय विशेषज्ञ की सलाह आवश्यक है।",
      links: [
        { label: "तकनीक", href: "/hi/technology" },
        { label: "फसल जानकारी", href: "/hi/crops" },
        { label: "विशेषताएँ", href: "/hi/features" },
        { label: "प्रभाव", href: "/hi/impact" },
        { label: "जिम्मेदार AI", href: "/hi/about" },
      ],
    },
  },
};

function localizeTree<T>(source: T, locale: Locale): T {
  if (typeof source === "string") {
    if (source.startsWith("/en/")) return source.replace("/en/", "/" + locale + "/") as T;
    if (/^https?:|^[^A-Za-z]*$/.test(source)) return source;
    return translated(locale, source) as T;
  }
  if (Array.isArray(source)) return source.map(value => localizeTree(value, locale)) as T;
  if (source && typeof source === "object") {
    return Object.fromEntries(Object.entries(source).map(([key, value]) => [key, localizeTree(value, locale)])) as T;
  }
  return source;
}

export const MARKETING_COPY = { ...primaryCopy } as Record<Locale, typeof primaryCopy.en>;
for (const locale of regionalLocales) {
  Object.defineProperty(MARKETING_COPY, locale, { configurable: true, get() {
    const copy = localizeTree(primaryCopy.en, locale);
    copy.mobile.screens = primaryCopy.en.mobile.screens;
    Object.defineProperty(MARKETING_COPY, locale, { value: copy });
    return copy;
  }});
}
function extend<T>(source: Record<CoreLocale, T>): Record<Locale, T> {
  const result = {...source} as Record<Locale,T>;
  for (const locale of regionalLocales) Object.defineProperty(result, locale, { get: () => localizeTree(source.en, locale) });
  return result;
}
export const CROP_EXPLORER_ITEMS: CropExplorerItem[] = cropSources.map(crop => ({
  ...crop, names: extend(crop.names), stages: extend(crop.stages), modules: extend(crop.modules), summary: extend(crop.summary),
}));
