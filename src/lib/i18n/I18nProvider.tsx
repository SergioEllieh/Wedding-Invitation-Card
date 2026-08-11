"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AppLocale } from "./config";
import type { Messages } from "./getMessages";

interface I18nContextValue {
  locale: AppLocale;
  messages: Messages;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  locale,
  messages,
  children,
}: I18nContextValue & { children: ReactNode }) {
  return (
    <I18nContext.Provider value={{ locale, messages }}>
      {children}
    </I18nContext.Provider>
  );
}

/** Client-side translation hook. Usage: const t = useTranslations(); t("hero.tapToOpen") */
export function useTranslations() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useTranslations must be used within I18nProvider");

  return function t(path: string): string {
    const value = path
      .split(".")
      .reduce<unknown>(
        (acc, key) =>
          typeof acc === "object" && acc !== null
            ? (acc as Record<string, unknown>)[key]
            : undefined,
        ctx.messages
      );
    return typeof value === "string" ? value : path;
  };
}

export function useLocale() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useLocale must be used within I18nProvider");
  return ctx.locale;
}
