export type WebsiteImageSlotKey =
  | "hero_background"
  | "date_separator"
  | "countdown_separator"
  | "story_separator"
  | "location_separator"
  | "gift_separator"
  | "rsvp_separator"
  | "story_hello"
  | "story_first_date"
  | "story_proposal"
  | "story_engagement"
  | "social_preview";

export type WebsiteImageSlot = {
  key: WebsiteImageSlotKey;
  group: "Hero" | "Section separators" | "Our Story" | "Social sharing";
  label: string;
  fallbackSrc: string | null;
  objectPosition?: string;
  cropAspect: number;
  outputWidth: number;
};

export const websiteImageSlots: WebsiteImageSlot[] = [
  {
    key: "hero_background",
    group: "Hero",
    label: "Hero background",
    fallbackSrc: "/images/hero-bg-3.jpeg",
    cropAspect: 9 / 16,
    outputWidth: 1440,
  },

  {
    key: "date_separator",
    group: "Section separators",
    label: "Date separator",
    fallbackSrc: "/images/hero-bg-2.jpeg",
    objectPosition: "center 58%",
    cropAspect: 540 / 400,
    outputWidth: 1440,
  },

  {
    key: "countdown_separator",
    group: "Section separators",
    label: "Countdown separator",
    fallbackSrc: "/images/hero-bg-3.jpeg",
    objectPosition: "center 62%",
    cropAspect: 540 / 400,
    outputWidth: 1440,
  },

  {
    key: "story_separator",
    group: "Section separators",
    label: "Our Story separator",
    fallbackSrc: "/images/hero-bg-a.jpeg",
    objectPosition: "center 56%",
    cropAspect: 540 / 400,
    outputWidth: 1440,
  },

  {
    key: "location_separator",
    group: "Section separators",
    label: "Location separator",
    fallbackSrc: "/images/hero-bg-a.jpeg",
    objectPosition: "center 56%",
    cropAspect: 540 / 400,
    outputWidth: 1440,
  },

  {
    key: "gift_separator",
    group: "Section separators",
    label: "Wedding gift separator",
    fallbackSrc: "/images/hero-bg-c.jpeg",
    objectPosition: "center 43%",
    cropAspect: 540 / 400,
    outputWidth: 1440,
  },

  {
    key: "rsvp_separator",
    group: "Section separators",
    label: "RSVP separator",
    fallbackSrc: "/images/hero-bg-a.jpeg",
    objectPosition: "center 58%",
    cropAspect: 540 / 400,
    outputWidth: 1440,
  },

  {
    key: "story_hello",
    group: "Our Story",
    label: "Hello memory",
    fallbackSrc: "/images/story/hello.png",
    cropAspect: 7 / 4,
    outputWidth: 1120,
  },

  {
    key: "story_first_date",
    group: "Our Story",
    label: "First date memory",
    fallbackSrc: "/images/story/firstdate.png",
    cropAspect: 1,
    outputWidth: 1120,
  },

  {
    key: "story_proposal",
    group: "Our Story",
    label: "Proposal memory",
    fallbackSrc: "/images/story/proposal.jpg",
    cropAspect: 1,
    outputWidth: 1120,
  },

  {
    key: "story_engagement",
    group: "Our Story",
    label: "Engagement memory",
    fallbackSrc: "/images/story/engagement1.png",
    cropAspect: 1,
    outputWidth: 1120,
  },

  {
    key: "social_preview",
    group: "Social sharing",
    label: "WhatsApp link preview",
    fallbackSrc: "/wedding-preview.jpg",
    cropAspect: 1200 / 630,
    outputWidth: 1200,
  },
];

export const websiteImageSlotByKey = Object.fromEntries(
  websiteImageSlots.map((slot) => [slot.key, slot]),
) as Record<WebsiteImageSlotKey, WebsiteImageSlot>;

export function isWebsiteImageSlotKey(
  value: string,
): value is WebsiteImageSlotKey {
  return value in websiteImageSlotByKey;
}