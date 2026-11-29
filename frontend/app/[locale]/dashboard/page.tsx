import { WorkspaceEntry } from "../../../components/shared/WorkspaceEntry";
import { isLocale, translated } from "../../../lib/locales";
import { notFound } from "next/navigation";
import { DashboardWorkspace } from "../../../components/dashboard/DashboardWorkspace";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <WorkspaceEntry role="expert" locale={locale}><DashboardWorkspace locale={locale} /></WorkspaceEntry>;
}
