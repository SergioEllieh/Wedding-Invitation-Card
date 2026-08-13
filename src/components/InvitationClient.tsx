"use client";

import { useState } from "react";
import Hero from "@/components/sections/Hero";
import CoupleSection from "@/components/sections/CoupleSection";
import Countdown from "@/components/sections/Countdown";
import DecorativeImageSeparator from "@/components/sections/DecorativeImageSeparator";
import EventSection from "@/components/sections/EventSection";
import OurStory from "@/components/sections/OurStory";
import RSVPSection from "@/components/sections/RSVPSection";
import GiftSection from "@/components/sections/GiftSection";
import Gallery from "@/components/sections/Gallery";
import ThankYou from "@/components/sections/ThankYou";
import type { CoupleSettings, GalleryImage, Guest, InvitedGuest, Rsvp, WeddingEvent } from "@/lib/types";

interface Props {
  guest: Guest;
  invitedGuests: InvitedGuest[];
  rsvp: Rsvp | null;
  events: WeddingEvent[];
  couple: CoupleSettings;
  gallery: GalleryImage[];
}

/**
 * Client-side orchestrator for the single, vertically-scrolling invitation.
 * Only the Hero gates content (the "Tap to Open" gesture) — every section
 * after that is reached purely by scrolling, never by a "Next" button.
 * Shared by both /[locale]/[slug] and the canonical /invite/[slug] route.
 */
export default function InvitationClient({ guest, invitedGuests, rsvp, events, couple, gallery }: Props) {
  const [isOpened, setIsOpened] = useState(false);

  const ceremony = events.find((e) => e.kind === "ceremony");
  const reception = events.find((e) => e.kind === "reception");
  const separatorImages = {
    dateToCountdown: { src: "/images/hero-bg-2.jpeg", objectPosition: "center 58%" },
    countdownToLocation: { src: "/images/hero-bg-3.jpeg", objectPosition: "center 62%" },
    storyToLocation: { src: "/images/hero-bg-a.jpeg", objectPosition: "center 56%" },
    locationToGift: { src: "/images/hero-bg-a.jpeg", objectPosition: "center 56%" },
    giftToRsvp: { src: "/images/hero-bg-c.jpeg", objectPosition: "center 43%" },
    rsvpToFooter: { src: "/images/hero-bg-a.jpeg", objectPosition: "center 58%" },
  };

  return (
    <main className="invite-viewport">
      <div className="invite-card">
        <div className="invite-scroll-stage">
          <div className="invite-hero-layer">
            <Hero couple={couple} onOpen={() => setIsOpened(true)} />
          </div>

          {isOpened && (
            <div className="invite-content-layer">
              <CoupleSection couple={couple} inviteSlug={guest.invite_slug} />
              <DecorativeImageSeparator {...separatorImages.dateToCountdown} />
              <Countdown weddingDate={couple.wedding_date} />
              <DecorativeImageSeparator {...separatorImages.countdownToLocation} />
              <OurStory />
              <DecorativeImageSeparator {...separatorImages.storyToLocation} />
              <EventSection ceremony={ceremony} reception={reception} />
              <DecorativeImageSeparator {...separatorImages.locationToGift} />
              <GiftSection guest={guest} couple={couple} />
              <DecorativeImageSeparator {...separatorImages.giftToRsvp} />
              <RSVPSection guest={guest} invitedGuests={invitedGuests} initialRsvp={rsvp} />
              <Gallery images={gallery} />
              <DecorativeImageSeparator {...separatorImages.rsvpToFooter} />
              <ThankYou couple={couple} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
