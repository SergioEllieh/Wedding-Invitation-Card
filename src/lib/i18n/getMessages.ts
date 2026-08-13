import "server-only";
import type { AppLocale } from "./config";

import en from "../../../messages/en.json";

const dictionaries: Record<AppLocale, typeof en> = { en };

export function getMessages(locale: AppLocale) {
  return dictionaries[locale] ?? dictionaries.en;
}

export type Messages = typeof en;
