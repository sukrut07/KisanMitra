import { registerCatalog, type Locale, type CoreLocale } from "./locales";

const loaders = {
  gu: () => import("../messages/gu.json"),
  pa: () => import("../messages/pa.json"),
  kn: () => import("../messages/kn.json"),
  ta: () => import("../messages/ta.json"),
  te: () => import("../messages/te.json"),
  bn: () => import("../messages/bn.json"),
};
export async function loadCatalog(locale: Locale) {
  if (!(locale in loaders)) return null;
  const { default: catalog } = await loaders[locale as Exclude<Locale, CoreLocale>]();
  registerCatalog(locale, catalog);
  return catalog;
}
