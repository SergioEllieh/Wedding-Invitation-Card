"use client";

import { useState } from "react";
import Hero from "@/components/sections/Hero";
import InvitationHeader from "@/components/sections/InvitationHeader";
import CoupleSection from "@/components/sections/CoupleSection";
import Countdown from "@/components/sections/Countdown";
import EventSection from "@/components/sections/EventSection";
import RSVPSection from "@/components/sections/RSVPSection";
import GiftSection from "@/components/sections/GiftSection";
import Gallery from "@/components/sections/Gallery";
import ThankYou from "@/components/sections/ThankYou";
import type { CoupleSettings, GalleryImage, Guest, Rsvp, WeddingEvent } from "@/lib/types";

interface Props {
  guest: Guest;
  rsvp: Rsvp | null;
  events: WeddingEvent[];
  couple: CoupleSettings;
  gallery: GalleryImage[];
}

/**
 * Client-side orchestrator for the single, vertically-scrolling invitation.
 * Only the Hero gates content (the "Tap to Open" gesture) — every section
 * after that is reached purely by scrolling, never by a "Next" button.
 */
export default function InvitationClient({ guest, rsvp, events, couple, gallery }: Props) {
  const [isOpened, setIsOpened] = useState(false);

  const ceremony = events.find((e) => e.kind === "ceremony");
  const reception = events.find((e) => e.kind === "reception");

  return (
    <main>
      <Hero couple={couple} onOpen={() => setIsOpened(true)} />

      {isOpened && (
        <>
          <InvitationHeader guest={guest} />
          <CoupleSection couple={couple} />
          <Countdown weddingDate={couple.wedding_date} />
          {ceremony && <EventSection event={ceremony} eyebrowKey="ceremony.eyebrow" tone="light" />}
          {reception && <EventSection event={reception} eyebrowKey="reception.eyebrow" tone="dark" />}
          <RSVPSection guest={guest} initialRsvp={rsvp} />
          <GiftSection guest={guest} couple={couple} />
          <Gallery images={gallery} />
          <ThankYou couple={couple} />
        </>
      )}
    </main>
  );
}
