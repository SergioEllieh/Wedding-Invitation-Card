import "server-only";
import { Resend } from "resend";
import type { Guest, Rsvp } from "@/lib/types";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/**
 * Notifies the couple's inbox whenever a guest submits or updates an RSVP.
 * Silently no-ops if RESEND_API_KEY isn't configured yet, so the RSVP flow
 * itself never fails because of email — this is a nice-to-have, not on the
 * critical path.
 */
export async function sendRsvpNotification(guest: Guest, rsvp: Rsvp) {
  if (!resend) return;

  const notifyTo = process.env.COUPLE_NOTIFICATION_EMAIL;
  if (!notifyTo) return;

  const attending = rsvp.status === "yes" ? `Yes (${rsvp.attending_count})` : "No";

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL ?? "Wedding <no-reply@yourdomain.com>",
    to: notifyTo,
    subject: `RSVP from ${guest.display_name}`,
    text: [
      `Guest: ${guest.display_name}`,
      `Invited by: ${guest.invited_by}`,
      `Attending: ${attending}`,
      rsvp.guest_names?.length ? `Names: ${rsvp.guest_names.join(", ")}` : null,
      rsvp.message ? `Message: ${rsvp.message}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  });
}
