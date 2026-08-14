"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import MapButton from "@/components/ui/MapButton";
import { Castle, Church, Clock3, MapPin } from "lucide-react";
import { useTranslations, useLocale } from "@/lib/i18n/I18nProvider";
import type { WeddingEvent } from "@/lib/types";
import type { WeddingContent } from "@/lib/weddingContent";

/** Ceremony + reception shown side by side, each in its own gold-bordered card. */
export default function EventSection({
  ceremony,
  reception,
  content,
}: {
  ceremony: WeddingEvent | undefined;
  reception: WeddingEvent | undefined;
  content: WeddingContent["location"];
}) {
  if (!ceremony && !reception) return null;

  return (
    <section className="px-6 py-24 text-center">
      <SectionReveal className="mx-auto max-w-4xl">
        {content.heading ? <h2 className="section-heading !text-ink-700">{content.heading}</h2> : null}
        <div className="divider-vine my-6" />
        <div className="grid gap-8 md:grid-cols-2">
          {ceremony && <EventCard event={ceremony} label={content.ceremonyLabel} mapLabel={content.ceremonyMapLabel || content.mapLabel} content={content} />}
          {reception && <EventCard event={reception} label={content.receptionLabel} mapLabel={content.receptionMapLabel || content.mapLabel} content={content} />}
        </div>
      </SectionReveal>
    </section>
  );
}

function EventCard({
  event,
  label,
  mapLabel,
  content,
}: {
  event: WeddingEvent;
  label: string;
  mapLabel: string;
  content: WeddingContent["location"];
}) {
  const locale = useLocale();
  const isCeremony = event.kind === "ceremony";
  const EventIcon = isCeremony ? Church : Castle;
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
    <div className="relative mt-6 rounded-2xl border-2 border-brass px-6 pb-8 pt-12 text-ink-700">
      <span className="absolute -top-6 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border-2 border-brass bg-paper text-brass-dark">
        <EventIcon size={23} strokeWidth={1.4} aria-hidden />
      </span>
      {label ? <p className="eyebrow text-brass-light">{label}</p> : null}
      <h2 className="section-heading mt-3 text-2xl !text-ink-700 md:text-3xl">{event.venue_name}</h2>
      <div className="divider-vine my-6" />
      <p className="font-body text-base">{dateLabel}</p>
      <p className="mt-3 flex items-center justify-center gap-2 font-body text-base text-brass-light">
        <Clock3 size={16} strokeWidth={1.7} aria-hidden />
        {timeLabel}
      </p>
      <p className="mt-4 flex items-center justify-center gap-2 font-body text-sm opacity-70">
        <MapPin size={16} strokeWidth={1.7} aria-hidden />
        {content.addressLabel}: {event.address.replace(/\bAalein\b/gi, "Aaklein")}
      </p>
      {event.maps_url && mapLabel ? <div className="mt-8"><MapButton href={event.maps_url} label={mapLabel} /></div> : null}
    </div>
  );
}
