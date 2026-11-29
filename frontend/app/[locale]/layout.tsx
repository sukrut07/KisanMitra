import { notFound } from "next/navigation";
import { isLocale } from "../../lib/locales";
import { loadCatalog } from "../../lib/load-catalog";
import { LanguageCatalog } from "../../components/shared/LanguageCatalog";
export default async function LocaleLayout({ params, children }: { params:Promise<{locale:string}>; children:React.ReactNode }) {
  const {locale} = await params;
  if (!isLocale(locale)) notFound();
  return <LanguageCatalog locale={locale} catalog={await loadCatalog(locale)}>{children}</LanguageCatalog>;
}
