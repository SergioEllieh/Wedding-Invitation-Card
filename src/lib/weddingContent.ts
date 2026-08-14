import { z } from "zod";
import type { CoupleSettings } from "@/lib/types";

export const weddingContentSchema = z.object({
  verse: z.object({ show: z.boolean(), text: z.string(), reference: z.string() }),
  invitation: z.object({
    eyebrow: z.string(), groomParents: z.string(), groomFamilyName: z.string(),
    brideParents: z.string(), brideFamilyName: z.string(), groomName: z.string(), brideName: z.string(),
    inviteLine: z.string(), celebrationLine: z.string(), dateLabel: z.string(), showDate: z.boolean(),
  }),
  countdown: z.object({ show: z.boolean(), heading: z.string(), subtitle: z.string(), days: z.string(), hours: z.string(), minutes: z.string(), seconds: z.string() }),
  story: z.object({ show: z.boolean(), heading: z.string(), items: z.array(z.object({ title: z.string(), date: z.string(), show: z.boolean() })).length(4) }),
  location: z.object({ show: z.boolean(), heading: z.string(), ceremonyLabel: z.string(), receptionLabel: z.string(), addressLabel: z.string(), mapLabel: z.string(), showCeremony: z.boolean(), showReception: z.boolean() }),
  gifts: z.object({ show: z.boolean(), heading: z.string(), body: z.string(), whishLabel: z.string(), numberLabel: z.string(), brideNumber: z.string(), groomNumber: z.string() }),
  rsvp: z.object({ show: z.boolean(), eyebrow: z.string(), heading: z.string(), yes: z.string(), no: z.string(), guestCountLabel: z.string(), attendeesLabel: z.string(), messageLabel: z.string(), submit: z.string(), update: z.string(), confirmationTitle: z.string(), confirmationYes: z.string(), confirmationNo: z.string(), editCta: z.string() }),
  footer: z.object({ show: z.boolean(), heading: z.string(), message: z.string(), signature: z.string() }),
});

export type WeddingContent = z.infer<typeof weddingContentSchema>;

export function defaultWeddingContent(couple: CoupleSettings): WeddingContent {
  return {
    verse: { show: true, text: "«إِذاً لَيْسَا بَعْدُ اثْنَيْنِ بَلْ جَسَدٌ وَاحِدٌ.\nفَالَّذِي جَمَعَهُ اللَّهُ لاَ يُفَرِّقُهُ إِنْسَانٌ»", reference: "متى ١٩:٦" },
    invitation: { eyebrow: "Together with their families", groomParents: "Jaber & Hayat", groomFamilyName: "Ellieh", brideParents: "Tony & Wafaa", brideFamilyName: "Dagher", groomName: couple.groom_name, brideName: couple.bride_name, inviteLine: "joyfully invite you", celebrationLine: "to celebrate their wedding celebration", dateLabel: "ON", showDate: true },
    countdown: { show: true, heading: "CountDown", subtitle: "Until Our Wedding Day", days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds" },
    story: { show: true, heading: "Our Story", items: [{ title: "Hello", date: "31 May 2024", show: true }, { title: "First Date", date: "8 June 2024", show: true }, { title: "Proposal", date: "14 June 2025", show: true }, { title: "Engagement", date: "5 July 2025", show: true }] },
    location: { show: true, heading: "Location", ceremonyLabel: "Ceremony", receptionLabel: "Reception", addressLabel: "Address", mapLabel: "Open in Google Maps", showCeremony: true, showReception: true },
    gifts: { show: true, heading: "Wedding Gift", body: "Your presence is the greatest gift of all. Should you wish to honor us further, a contribution via Whish is warmly welcomed.", whishLabel: "Whish Money", numberLabel: "Whish Number", brideNumber: couple.bride_whish_phone ?? "", groomNumber: couple.groom_whish_phone ?? "" },
    rsvp: { show: true, eyebrow: "RSVP", heading: "Will you join us?", yes: "Joyfully accept", no: "Regretfully decline", guestCountLabel: "Number of guests attending", attendeesLabel: "Who will be attending?", messageLabel: "A message for the couple (optional)", submit: "Send RSVP", update: "Update RSVP", confirmationTitle: "Thank you!", confirmationYes: "We can't wait to celebrate with you.", confirmationNo: "You'll be missed — thank you for letting us know.", editCta: "Edit your response" },
    footer: { show: true, heading: "With love and gratitude", message: couple.closing_message ?? "", signature: `${couple.groom_name} & ${couple.bride_name}` },
  };
}

export function mergeWeddingContent(couple: CoupleSettings, override: unknown): WeddingContent {
  const defaults = defaultWeddingContent(couple);
  const parsed = weddingContentSchema.partial().safeParse(override);
  if (!parsed.success || !parsed.data) return defaults;
  return {
    ...defaults,
    ...parsed.data,
    verse: { ...defaults.verse, ...parsed.data.verse },
    invitation: { ...defaults.invitation, ...parsed.data.invitation },
    countdown: { ...defaults.countdown, ...parsed.data.countdown },
    story: { ...defaults.story, ...parsed.data.story },
    location: { ...defaults.location, ...parsed.data.location },
    gifts: { ...defaults.gifts, ...parsed.data.gifts },
    rsvp: { ...defaults.rsvp, ...parsed.data.rsvp },
    footer: { ...defaults.footer, ...parsed.data.footer },
  };
}