"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import MapButton from "@/components/ui/MapButton";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import { useLocale } from "@/lib/i18n/I18nProvider";
import type { WeddingEvent } from "@/lib/types";

/** Shared layout for both the Ceremony and Reception sections. */
export default function EventSection({
  event,
  eyebrowKey,
  tone,
}: {
  event: WeddingEvent;
  eyebrowKey: "ceremony.eyebrow" | "reception.eyebrow";
  tone: "light" | "dark";
}) {
  const t = useTranslations();
  const locale = useLocale();
  const startsAt = new Date(event.starts_at);

  const dateLabel = startsAt.toLocaleDateString(locale, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const timeLabel = startsAt.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });

  const isDark = tone === "dark";

  return (
    <section
      className={`px-6 py-24 text-center ${isDark ? "bg-ink text-paper" : "bg-paper text-ink-700"}`}
    >
      <SectionReveal className="mx-auto max-w-xl">
        <p className={`eyebrow ${isDark ? "text-brass-light" : ""}`}>{t(eyebrowKey)}</p>
        <h2 className="section-heading mt-3">{event.name}</h2>
        <div className="divider-vine my-6" />
        <p className="font-body text-base">{dateLabel}</p>
        <p className="font-body text-base text-brass-dark">{timeLabel}</p>
        <p className="mt-4 font-body text-sm opacity-80">{event.venue_name}</p>
        <p className="font-body text-sm opacity-70">{event.address}</p>
        <div className="mt-8">
          <MapButton href={event.maps_url} label={t(eyebrowKey === "ceremony.eyebrow" ? "ceremony.openInMaps" : "reception.openInMaps")} />
        </div>
      </SectionReveal>
    </section>
  );
}
