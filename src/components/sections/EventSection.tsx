"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import MapButton from "@/components/ui/MapButton";
import { useTranslations, useLocale } from "@/lib/i18n/I18nProvider";
import type { WeddingEvent } from "@/lib/types";

/** Ceremony + reception shown side by side, each in its own gold-bordered card. */
export default function EventSection({
  ceremony,
  reception,
}: {
  ceremony: WeddingEvent | undefined;
  reception: WeddingEvent | undefined;
}) {
  if (!ceremony && !reception) return null;

  return (
    <section className="px-6 py-24 text-center">
      <SectionReveal className="mx-auto max-w-4xl">
        <h2 className="section-heading !text-ink-700 mb-10">Locations</h2>
        <div className="grid gap-8 md:grid-cols-2">
          {ceremony && <EventCard event={ceremony} eyebrowKey="ceremony.eyebrow" />}
          {reception && <EventCard event={reception} eyebrowKey="reception.eyebrow" />}
        </div>
      </SectionReveal>
    </section>
  );
}

function EventCard({
  event,
  eyebrowKey,
}: {
  event: WeddingEvent;
  eyebrowKey: "ceremony.eyebrow" | "reception.eyebrow";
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
    <div className="rounded-2xl border-2 border-brass px-6 py-8 text-ink-700">
      <p className="eyebrow text-brass-light">{t(eyebrowKey)}</p>
      <h2 className="section-heading mt-3 text-2xl !text-ink-700 md:text-3xl">{event.venue_name}</h2>
      <div className="divider-vine my-6" />
      <p className="font-body text-base">{dateLabel}</p>
      <p className="font-body text-base text-brass-light">{timeLabel}</p>
      <p className="mt-4 font-body text-sm opacity-70">
        {t("location.addressLabel")}: {event.address}
      </p>
      <div className="mt-8">
        <MapButton href={event.maps_url} label={t(eyebrowKey === "ceremony.eyebrow" ? "ceremony.openInMaps" : "reception.openInMaps")} />
      </div>
    </div>
  );
}
