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
import { websiteImageSlotByKey, type WebsiteImageSlotKey } from "@/lib/imageSlots";
import { storagePublicUrl } from "@/lib/supabase/storage";
import type { CoupleSettings, GalleryImage, Guest, InvitedGuest, Rsvp, WebsiteImage, WeddingEvent } from "@/lib/types";
import type { WeddingContent } from "@/lib/weddingContent";

interface Props {
  guest: Guest;
  invitedGuests: InvitedGuest[];
  rsvp: Rsvp | null;
  events: WeddingEvent[];
  couple: CoupleSettings;
  gallery: GalleryImage[];
  images: WebsiteImage[];
  content: WeddingContent;
}

/**
 * Client-side orchestrator for the single, vertically-scrolling invitation.
 * Only the Hero gates content (the "Tap to Open" gesture) — every section
 * after that is reached purely by scrolling, never by a "Next" button.
 * Shared by both /[locale]/[slug] and the canonical /invite/[slug] route.
 */
export default function InvitationClient({ guest, invitedGuests, rsvp, events, couple, gallery, images, content }: Props) {
  const [isOpened, setIsOpened] = useState(false);

  const ceremony = events.find((e) => e.kind === "ceremony");
  const reception = events.find((e) => e.kind === "reception");
  const configuredImages = new Map(images.map((image) => [image.key, storagePublicUrl(image.storage_bucket, image.storage_path)]));
  const imageSrc = (key: WebsiteImageSlotKey) => configuredImages.get(key) ?? websiteImageSlotByKey[key].fallbackSrc;
  const separatorImages = {
    dateToCountdown: { src: imageSrc("date_separator"), objectPosition: websiteImageSlotByKey.date_separator.objectPosition },
    countdownToLocation: { src: imageSrc("countdown_separator"), objectPosition: websiteImageSlotByKey.countdown_separator.objectPosition },
    storyToLocation: { src: imageSrc("story_separator"), objectPosition: websiteImageSlotByKey.story_separator.objectPosition },
    locationToGift: { src: imageSrc("location_separator"), objectPosition: websiteImageSlotByKey.location_separator.objectPosition },
    giftToRsvp: { src: imageSrc("gift_separator"), objectPosition: websiteImageSlotByKey.gift_separator.objectPosition },
    rsvpToFooter: { src: imageSrc("rsvp_separator"), objectPosition: websiteImageSlotByKey.rsvp_separator.objectPosition },
  };
  const couplePhotoSrc = couple.couple_photo_path ? storagePublicUrl("media", couple.couple_photo_path) : null;

  return (
    <main className="invite-viewport">
      <div className="invite-card">
        <div className="invite-scroll-stage">
          <div className="invite-hero-layer">
            <Hero couple={couple} backgroundSrc={imageSrc("hero_background")!} onOpen={() => setIsOpened(true)} />
          </div>

          {isOpened && (
            <div className="invite-content-layer">
              <CoupleSection couple={couple} content={content} inviteSlug={guest.invite_slug} photoSrc={couplePhotoSrc} />
              <DecorativeImageSeparator {...separatorImages.dateToCountdown} />
              {content.countdown.show ? <><Countdown weddingDate={couple.wedding_date} content={content.countdown} /><DecorativeImageSeparator {...separatorImages.countdownToLocation} /></> : null}
              {content.story.show ? <><OurStory content={content.story} imageSources={{ hello: imageSrc("story_hello")!, firstDate: imageSrc("story_first_date")!, proposal: imageSrc("story_proposal")!, engagement: imageSrc("story_engagement")! }} /><DecorativeImageSeparator {...separatorImages.storyToLocation} /></> : null}
              {content.location.show ? <><EventSection content={content.location} ceremony={content.location.showCeremony ? ceremony : undefined} reception={content.location.showReception ? reception : undefined} /><DecorativeImageSeparator {...separatorImages.locationToGift} /></> : null}
              {content.gifts.show ? <><GiftSection guest={guest} couple={couple} content={content.gifts} /><DecorativeImageSeparator {...separatorImages.giftToRsvp} /></> : null}
              {content.rsvp.show ? <RSVPSection content={content.rsvp} guest={guest} invitedGuests={invitedGuests} initialRsvp={rsvp} /> : null}
              <Gallery images={gallery} />
              <DecorativeImageSeparator {...separatorImages.rsvpToFooter} />
              {content.footer.show ? <ThankYou couple={couple} content={content.footer} /> : null}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
