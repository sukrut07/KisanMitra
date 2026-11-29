"use client";
import { registerCatalog, type Locale } from "../../lib/locales";
export function LanguageCatalog({ locale, catalog, children }: {
  locale: Locale; catalog: Record<string,string> | null; children: React.ReactNode;
}) {
  if (catalog) registerCatalog(locale, catalog);
  return children;
}
