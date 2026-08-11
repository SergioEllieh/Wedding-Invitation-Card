"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import { useCountdown } from "@/hooks/useCountdown";
import { useTranslations } from "@/lib/i18n/I18nProvider";

export default function Countdown({ weddingDate }: { weddingDate: string }) {
  const t = useTranslations();
  const { days, hours, minutes, seconds, isPast } = useCountdown(weddingDate);

  const units = [
    { value: days, label: t("countdown.days") },
    { value: hours, label: t("countdown.hours") },
    { value: minutes, label: t("countdown.minutes") },
    { value: seconds, label: t("countdown.seconds") },
  ];

  return (
    <section className="bg-paper px-6 py-24 text-center">
      <SectionReveal className="mx-auto max-w-2xl">
        <h2 className="section-heading">{t("countdown.heading")}</h2>
        <div className="divider-vine my-6" />
        {isPast ? (
          <p className="font-script text-3xl italic text-brass-dark">&mdash;</p>
        ) : (
          <div className="mt-8 grid grid-cols-4 gap-3 sm:gap-6">
            {units.map((unit) => (
              <div key={unit.label} className="flex flex-col items-center">
                <span className="font-display text-3xl text-ink-700 sm:text-5xl tabular-nums">
                  {String(unit.value).padStart(2, "0")}
                </span>
                <span className="mt-2 text-[10px] uppercase tracking-widest2 text-brass-dark sm:text-xs">
                  {unit.label}
                </span>
              </div>
            ))}
          </div>
        )}
      </SectionReveal>
    </section>
  );
}
