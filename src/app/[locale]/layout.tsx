import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Fraunces, Cormorant_Garamond, Manrope } from "next/font/google";
import { isAppLocale, localeDirection, locales, type AppLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/getMessages";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { AudioProvider } from "@/context/AudioProvider";
import MusicToggle from "@/components/ui/MusicToggle";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600"],
});
const script = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-script",
  weight: ["400", "500", "600"],
  style: ["italic", "normal"],
});
const body = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});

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

  const messages = getMessages(locale as AppLocale);
  const dir = localeDirection[locale as AppLocale];

  return (
    <html lang={locale} dir={dir} className={`${display.variable} ${script.variable} ${body.variable}`}>
      <body>
        <I18nProvider locale={locale as AppLocale} messages={messages}>
          <AudioProvider>
            <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between p-4 md:p-6 pointer-events-none">
              <div className="pointer-events-auto">
                <LanguageSwitcher currentLocale={locale as AppLocale} />
              </div>
              <div className="pointer-events-auto">
                <MusicToggle />
              </div>
            </div>
            {children}
          </AudioProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
