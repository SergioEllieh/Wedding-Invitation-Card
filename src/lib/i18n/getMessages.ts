import "server-only";
import type { AppLocale } from "./config";

// Static imports so Next can statically analyze + bundle-split per locale.
import en from "../../../messages/en.json";
import ar from "../../../messages/ar.json";

const dictionaries: Record<AppLocale, typeof en> = { en, ar };

export function getMessages(locale: AppLocale) {
  return dictionaries[locale] ?? dictionaries.en;
}

export type Messages = typeof en;
