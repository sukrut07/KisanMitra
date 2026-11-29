export const languages = { en:"English", mr:"मराठी", hi:"हिन्दी", gu:"ગુજરાતી", pa:"ਪੰਜਾਬੀ", kn:"ಕನ್ನಡ", ta:"தமிழ்", te:"తెలుగు", bn:"বাংলা" } as const;
export type Locale = keyof typeof languages;
export type CoreLocale = "en" | "mr" | "hi";
export const regionalLocales = Object.keys(languages).filter((locale): locale is Exclude<Locale,CoreLocale> =>
  locale !== "en" && locale !== "mr" && locale !== "hi");
type Dictionary = Record<string, string>;
const catalogs: Partial<Record<Locale, Dictionary>> = {};
export function registerCatalog(locale: Locale, catalog: Dictionary) {
  catalogs[locale] = catalog;
}
export const brands: Record<Locale,string> = { en:"KisanMitra", mr:"किसानमित्र", hi:"किसानमित्र", gu:"કિસાનમિત્ર", pa:"ਕਿਸਾਨਮਿੱਤਰ", kn:"ಕಿಸಾನ್‌ಮಿತ್ರ", ta:"கிசான்மித்ரா", te:"కిసాన్‌మిత్ర", bn:"কিসানমিত্র" };
export function isLocale(value: string): value is Locale { return Object.hasOwn(languages, value); }
export function translated(locale: string, en: string, mr?: string, hi?: string): string {
  if (locale === "en") return en;
  if (locale === "mr") return mr || en;
  if (locale === "hi") return hi || en;
  return catalogs[locale as keyof typeof catalogs]?.[en] ?? ("English · " + en);
}
