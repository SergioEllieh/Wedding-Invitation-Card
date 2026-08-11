"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { Guest } from "@/lib/types";

/** Personalized invitation block — guest/family name, custom message, party size. */
export default function InvitationHeader({ guest }: { guest: Guest }) {
  const t = useTranslations();

  return (
    <section className="bg-paper px-6 py-24 text-center">
      <SectionReveal className="mx-auto max-w-xl">
        <p className="eyebrow">{t("invitation.youAreInvited")}</p>
        <h2 className="section-heading mt-3">{guest.display_name}</h2>
        <div className="divider-vine my-6" />
        {guest.invitation_message && (
          <p className="text-balance font-body text-base leading-relaxed text-ink-500">
            {guest.invitation_message}
          </p>
        )}
        <p className="mt-6 text-xs uppercase tracking-widest2 text-brass-dark">
          {t("invitation.maxGuestsLabel").replace("{count}", String(guest.max_guests))}
        </p>
      </SectionReveal>
    </section>
  );
}
