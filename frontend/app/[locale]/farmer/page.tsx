import { WorkspaceEntry } from "../../../components/shared/WorkspaceEntry";
import { isLocale, translated } from "../../../lib/locales";
import { notFound } from "next/navigation";
import { FarmerWorkspace } from "../../../components/farmer/FarmerWorkspace";

export default async function FarmerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <WorkspaceEntry role="farmer" locale={locale}><FarmerWorkspace locale={locale} /></WorkspaceEntry>;
}
