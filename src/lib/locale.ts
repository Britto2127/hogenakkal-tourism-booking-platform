import { cookies } from "next/headers";
import { DEFAULT_LOCALE, normalizeLocale, t as translate, type DictKey, type Locale } from "./i18n";

export const LOCALE_COOKIE = "hg_locale";

/** Read the active locale inside server components / actions. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

/** A bound translator for server components. */
export async function getT() {
  const locale = await getLocale();
  return (key: DictKey) => translate(locale, key);
}

export { DEFAULT_LOCALE, translate, type Locale };
