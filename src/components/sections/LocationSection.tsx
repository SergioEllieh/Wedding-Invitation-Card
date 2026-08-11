"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import MapButton from "@/components/ui/MapButton";
import { useTranslations, useLocale } from "@/lib/i18n/I18nProvider";
import type { WeddingEvent } from "@/lib/types";

/** Combined ceremony + reception location cards, shown after RSVP so guests can plan travel. */
export default function LocationSection({
  ceremony,
  reception,
}: {
  ceremony: WeddingEvent | undefined;
  reception: WeddingEvent | undefined;
}) {
  const t = useTranslations();

  if (!ceremony && !reception) return null;

  return (
    <section className="px-6 py-24 text-center text-ink-700">
      <SectionReveal className="mx-auto max-w-4xl">
        <p className="eyebrow text-brass-light">{t("location.eyebrow")}</p>
        <h2 className="section-heading mt-3 text-ink-700">{t("location.heading")}</h2>
        <div className="divider-vine my-6" />

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          {ceremony && (
            <LocationCard
              event={ceremony}
              labelKey="ceremony.eyebrow"
              descriptionKey="location.ceremonyDescription"
              mapsLabelKey="ceremony.openInMaps"
            />
          )}
          {reception && (
            <LocationCard
              event={reception}
              labelKey="reception.eyebrow"
              descriptionKey="location.receptionDescription"
              mapsLabelKey="reception.openInMaps"
            />
          )}
        </div>
      </SectionReveal>
    </section>
  );
}

function LocationCard({
  event,
  labelKey,
  descriptionKey,
  mapsLabelKey,
}: {
  event: WeddingEvent;
  labelKey: "ceremony.eyebrow" | "reception.eyebrow";
  descriptionKey: "location.ceremonyDescription" | "location.receptionDescription";
  mapsLabelKey: "ceremony.openInMaps" | "reception.openInMaps";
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

  return (
    <div className="rounded-2xl border-2 border-brass bg-paper p-8">
      <p className="eyebrow text-brass-light">{t(labelKey)}</p>
      <h3 className="mt-2 font-display text-xl text-ink-700">{event.venue_name}</h3>
      <p className="mt-3 font-body text-sm opacity-80">{t(descriptionKey)}</p>
      <p className="mt-4 font-body text-sm">{dateLabel}</p>
      <p className="font-body text-sm text-brass-light">{timeLabel}</p>
      <p className="mt-2 font-body text-xs opacity-70">
        {t("location.addressLabel")}: {event.address}
      </p>
      <div className="mt-6">
        <MapButton href={event.maps_url} label={t(mapsLabelKey)} />
      </div>
    </div>
  );
}
