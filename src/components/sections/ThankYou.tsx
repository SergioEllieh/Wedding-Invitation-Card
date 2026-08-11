"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";

export default function ThankYou({ couple }: { couple: CoupleSettings }) {
  const t = useTranslations();

  return (
    <section className="bg-ink px-6 py-32 text-center text-paper">
      <SectionReveal className="mx-auto max-w-lg">
        <h2 className="font-display text-3xl md:text-4xl">{t("thankYou.heading")}</h2>
        {couple.closing_message && (
          <p className="mt-6 font-body text-base opacity-80">{couple.closing_message}</p>
        )}
        <p className="mt-10 font-script text-3xl italic text-brass-light">
          {t("thankYou.signature")
            .replace("{bride}", couple.bride_name)
            .replace("{groom}", couple.groom_name)}
        </p>
      </SectionReveal>
    </section>
  );
}
