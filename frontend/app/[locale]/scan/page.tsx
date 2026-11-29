import { notFound } from "next/navigation";
import { isLocale } from "../../../lib/locales";
import { MobileScanner } from "../../../components/mobile-connect/MobileScanner";
export default async function ScanPage({params}:{params:Promise<{locale:string}>}) {
  const {locale} = await params;
  if (!isLocale(locale)) notFound();
  return <MobileScanner locale={locale}/>;
}
