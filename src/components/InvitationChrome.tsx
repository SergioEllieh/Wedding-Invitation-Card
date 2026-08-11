import type { ReactNode } from "react";
import type { AppLocale } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/getMessages";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { SetHtmlLangDir } from "@/lib/i18n/SetHtmlLangDir";
import { AudioProvider } from "@/context/AudioProvider";
import MusicToggle from "@/components/ui/MusicToggle";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher";

/**
 * Shared chrome (i18n context, <html lang/dir> sync, audio context, floating
 * language/music controls) for every route that renders an invitation:
 * /[locale]/[slug] and the canonical /invite/[slug].
 */
export function InvitationChrome({
  locale,
  children,
}: {
  locale: AppLocale;
  children: ReactNode;
}) {
  const messages = getMessages(locale);

  return (
    <>
      <SetHtmlLangDir locale={locale} />
      <I18nProvider locale={locale} messages={messages}>
        <AudioProvider>
          <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between p-4 md:p-6 pointer-events-none">
            <div className="pointer-events-auto">
              <LanguageSwitcher currentLocale={locale} />
            </div>
            <div className="pointer-events-auto">
              <MusicToggle />
            </div>
          </div>
          {children}
        </AudioProvider>
      </I18nProvider>
    </>
  );
}
