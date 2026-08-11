"use client";

import { useEffect } from "react";
import { localeDirection, type AppLocale } from "@/lib/i18n/config";

/** Syncs `<html lang dir>` when the locale layout mounts (root layout owns the tags). */
export function SetHtmlLangDir({ locale }: { locale: AppLocale }) {
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = localeDirection[locale];
  }, [locale]);

  return null;
}
