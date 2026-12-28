"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LOCALES, LOCALE_LABEL, type Locale } from "@/lib/i18n";

export function LanguageToggle({ current, variant = "light" }: { current: Locale; variant?: "light" | "dark" }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function setLocale(next: Locale) {
    if (next === current || pending) return;
    document.cookie = `hg_locale=${next}; path=/; max-age=${60 * 60 * 24 * 365}`;
    start(() => router.refresh());
  }

  return (
    <>
    <label className="sr-only" htmlFor="site-language">Language / மொழி</label>
    <select
      id="site-language"
      value={current}
      onChange={(event) => setLocale(event.target.value as Locale)}
      disabled={pending}
      className={`max-w-24 rounded-lg border px-2 py-2 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-teal-500 sm:max-w-none ${
        variant === "dark"
          ? "border-white/25 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-700"
      }`}
    >
      {LOCALES.map((code) => (
        <option key={code} value={code}>{LOCALE_LABEL[code]}</option>
      ))}
    </select>
    </>
  );
}
