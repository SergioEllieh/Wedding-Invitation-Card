"use client";

import { usePathname, useRouter } from "next/navigation";
import { locales, type AppLocale } from "@/lib/i18n/config";
import { useTranslations } from "@/lib/i18n/I18nProvider";

export default function LanguageSwitcher({ currentLocale }: { currentLocale: AppLocale }) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations();

  function switchTo(locale: AppLocale) {
    if (locale === currentLocale) return;
    const rest = pathname.split("/").slice(2).join("/"); // strip current /<locale>
    router.push(`/${locale}/${rest}`);
  }

  return (
    <div
      role="group"
      aria-label={t("language.label")}
      className="flex overflow-hidden rounded-full border border-brass/40 bg-paper/80 text-xs backdrop-blur"
    >
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          onClick={() => switchTo(locale)}
          className={`px-3 py-2 uppercase tracking-wide transition ${
            locale === currentLocale
              ? "bg-brass text-paper"
              : "text-brass-dark hover:bg-paper"
          }`}
        >
          {locale}
        </button>
      ))}
    </div>
  );
}
