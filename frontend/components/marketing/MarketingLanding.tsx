"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { StoryViewport } from "./StoryViewport";
import { Locale } from "../../data/marketingContent";
import { useDeviceCapability } from "../../hooks/useDeviceCapability";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { useWebGLSupport } from "../../hooks/useWebGLSupport";
import { ScrollProvider, useStoryState } from "../animation/ScrollProvider";
import { Navigation } from "./Navigation";
import { HeroSection } from "./HeroSection";
import { SoilStorySection } from "./SoilStorySection";
import { ClimateStorySection } from "./ClimateStorySection";
import { CropIntelligenceSection } from "./CropIntelligenceSection";
import { CropExplorer } from "./CropExplorer";
import { FarmStateSection } from "./FarmStateSection";
import { MobileShowcase } from "./MobileShowcase";
import { DashboardShowcase } from "./DashboardShowcase";
import { ImpactSection } from "./ImpactSection";
import { KnowledgeSection } from "./KnowledgeSection";
import { Footer } from "./Footer";
import "../../app/marketing/editorial.css";

function MarketingStoryBody({
  locale,
  onLocaleChange,
  activeLayer,
  onSelectLayer,
  rainMode,
  onToggleRain,
  useWebGL,
  reducedMotion,
  dprMax,
  allowParticles,
}: {
  locale: Locale;
  onLocaleChange: (l: Locale) => void;
  activeLayer: number;
  onSelectLayer: (idx: number) => void;
  rainMode: boolean;
  onToggleRain: (rain: boolean) => void;
  useWebGL: boolean;
  reducedMotion: boolean;
  dprMax: number;
  allowParticles: boolean;
}) {
  const story = useStoryState();

  const farmerHref = `/${locale}/farmer`;
  const dashboardHref = `/${locale}/dashboard`;

  const handleLayerClick = useCallback(
    (idx: number) => {
      onSelectLayer(idx);
      story.current.moisture = idx === 3;
      story.current.roots = idx === 1;
      story.current.manualLayer = idx;
    },
    [onSelectLayer, story],
  );

  const handleRainToggle = useCallback(
    (rain: boolean) => {
      onToggleRain(rain);
      story.current.manualRain = rain;
    },
    [onToggleRain, story],
  );

  return (
    <main className="field-site" lang={locale}>
      <Navigation
        locale={locale}
        onLocaleChange={onLocaleChange}
        farmerHref={farmerHref}
        dashboardHref={dashboardHref}
      />

      <div className="km-story-boundary">
      {useWebGL && <StoryViewport dprMax={dprMax} allowParticles={allowParticles} />}
      <HeroSection
        locale={locale}
        farmerHref={farmerHref}
        dashboardHref={dashboardHref}
        renderFallbackInside={!useWebGL}
      />

      <SoilStorySection
        locale={locale}
        activeLayer={activeLayer}
        onSelectLayer={handleLayerClick}
        showStaticVisual={!useWebGL}
      />

      <ClimateStorySection
        locale={locale}
        rainMode={rainMode}
        onToggleRain={handleRainToggle}
      />

      </div>

      <CropIntelligenceSection locale={locale} farmerHref={farmerHref} />

      <CropExplorer locale={locale} />

      <FarmStateSection locale={locale} reducedMotion={reducedMotion} />

      <MobileShowcase locale={locale} farmerHref={farmerHref} />

      <DashboardShowcase locale={locale} dashboardHref={dashboardHref} />

      <ImpactSection locale={locale} />

      <KnowledgeSection locale={locale} />

      <Footer
        locale={locale}
        onLocaleChange={onLocaleChange}
        farmerHref={farmerHref}
        dashboardHref={dashboardHref}
      />
    </main>
  );
}

export function MarketingLanding({ initialLocale = "en" }: { initialLocale?: Locale }) {
  const locale = initialLocale;
  const router = useRouter();
  const [activeLayer, setActiveLayer] = useState(0);
  const [rainMode, setRainMode] = useState(false);

  const reducedMotion = useReducedMotion();
  const webglSupported = useWebGLSupport();
  const capability = useDeviceCapability();
  const useWebGL = !reducedMotion && webglSupported && capability.tier !== "low";

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <ScrollProvider enabled={useWebGL} onLayerChange={setActiveLayer}>
      <MarketingStoryBody
        locale={locale}
        onLocaleChange={(next) => router.push(`/${next}${location.search}${location.hash}`, { scroll: false })}
        activeLayer={activeLayer}
        onSelectLayer={setActiveLayer}
        rainMode={rainMode}
        onToggleRain={setRainMode}
        useWebGL={useWebGL}
        reducedMotion={reducedMotion}
        dprMax={capability.dprMax}
        allowParticles={capability.allowParticles}
      />
    </ScrollProvider>
  );
}
