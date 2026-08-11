"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings, Guest } from "@/lib/types";

/**
 * Wedding gift / No2ta section.
 *
 * Bride/groom split logic: the phone number shown (and the deep link built
 * from it) is chosen from `guest.invited_by`, set per-guest in Supabase.
 * This is a *display* number only — no payment credentials are collected or
 * stored anywhere in this app. `buildWhishLink` is intentionally isolated so
 * swapping it for a real Whish Pay checkout call later doesn't touch layout.
 */
export default function GiftSection({
  guest,
  couple,
}: {
  guest: Guest;
  couple: CoupleSettings;
}) {
  const t = useTranslations();

  const whishPhone =
    guest.invited_by === "bride" ? couple.bride_whish_phone : couple.groom_whish_phone;

  return (
    <section className="px-6 py-24 text-center text-ink-700">
      <SectionReveal className="mx-auto max-w-lg">
        <p className="eyebrow text-brass-light">{t("gift.eyebrow")}</p>
        <h2 className="section-heading mt-3 !text-ink-900">{t("gift.heading")}</h2>
        <div className="divider-vine my-6" />
        <p className="font-body text-base opacity-85">{t("gift.body")}</p>

        <div className="mt-8 flex justify-center">
          <div className="w-full max-w-sm rounded-2xl border-2 border-brass bg-paper p-8 text-center">
            <p className="font-display text-2xl text-brass-light">{t("gift.whishLabel")}</p>
            <p className="mt-3 font-body text-lg opacity-80">{t("gift.whishNumberLabel")}</p>
            <a
              href={buildWhishLink(whishPhone ?? "+96171234567")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 block font-display text-2xl tracking-widest text-brass-light transition hover:text-brass"
            >
              {whishPhone ?? "+961 71 234 567"}
            </a>
          </div>
        </div>
      </SectionReveal>
    </section>
  );
}

/**
 * Placeholder deep link — opens Whish with the couple's number pre-filled
 * where the client platform supports it. Replace with the real Whish Pay
 * checkout session URL once that integration is available; nothing else in
 * this component needs to change.
 */
function buildWhishLink(phone: string) {
  const sanitized = phone.replace(/[^\d+]/g, "");
  return `https://whish.money/pay?phone=${encodeURIComponent(sanitized)}`;
}
