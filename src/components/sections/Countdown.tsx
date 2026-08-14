"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import { useCountdown } from "@/hooks/useCountdown";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { WeddingContent } from "@/lib/weddingContent";

export default function Countdown({ weddingDate, content }: { weddingDate: string; content: WeddingContent["countdown"] }) {
  const { days, hours, minutes, seconds, isPast } = useCountdown(weddingDate);

  const units = [
    { value: days, label: content.days }, { value: hours, label: content.hours }, { value: minutes, label: content.minutes }, { value: seconds, label: content.seconds },
  ];
  
  return (
    <section className="px-6 py-24 text-center">
      <SectionReveal className="mx-auto max-w-2xl">
        {content.heading ? <h2 className="section-heading">{content.heading}</h2> : null}
        <div className="divider-vine my-6" />
        {isPast ? (
          <p className="font-script text-3xl italic text-brass-dark">&mdash;</p>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-4 gap-3 sm:gap-6">
              {units.map((unit) => (
                <div
                  key={unit.label}
                  className="flex min-w-0 flex-col items-center rounded-2xl border border-brass/30 bg-paper-dim/45 px-2 py-5 shadow-[0_8px_20px_rgba(70,46,12,0.08)] sm:px-4 sm:py-6"
                >
                  <span className="font-display text-3xl text-ink-700 sm:text-5xl tabular-nums">
                    {String(unit.value).padStart(2, "0")}
                  </span>
                  <span className="mt-2 text-[10px] uppercase tracking-widest2 text-brass-dark sm:text-xs">
                    {unit.label}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-6 font-script text-2xl italic text-brass-dark sm:text-3xl">
              {content.subtitle}
            </p>
          </>
        )}
      </SectionReveal>
    </section>
  );
}
