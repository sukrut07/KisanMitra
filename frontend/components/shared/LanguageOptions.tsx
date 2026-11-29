import { languages } from "../../lib/locales";
export function LanguageOptions() {
  return Object.entries(languages).map(([value, name]) => <option key={value} value={value} lang={value}>{name}</option>);
}
