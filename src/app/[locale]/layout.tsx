import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { isAppLocale, locales, type AppLocale } from "@/lib/i18n/config";
import { InvitationChrome } from "@/components/InvitationChrome";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isAppLocale(locale)) notFound();

  return <InvitationChrome locale={locale as AppLocale}>{children}</InvitationChrome>;
}
