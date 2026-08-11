import { notFound } from "next/navigation";
import { defaultLocale, isAppLocale, type AppLocale } from "@/lib/i18n/config";
import { getInvitationData } from "@/lib/supabase/invitation";
import { InvitationChrome } from "@/components/InvitationChrome";
import InvitationClient from "@/components/InvitationClient";

export const revalidate = 0; // always fresh — RSVP state must never be stale

/**
 * Canonical, permanent invitation URL: /invite/<invite_slug>, e.g.
 * /invite/nemer-ellieh or /invite/el-ellieh-family. The slug identifies the
 * guest/family by name — never a database id or a random token — and the
 * server resolves everything (guest, RSVP, wedding info) from it. Locale is
 * derived from the guest's `preferred_locale`, so the guest never has to
 * pick a language or re-identify themselves.
 */
export default async function InvitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getInvitationData(slug);
  if (!data) notFound();

  const locale: AppLocale = isAppLocale(data.guest.preferred_locale ?? "")
    ? (data.guest.preferred_locale as AppLocale)
    : defaultLocale;

  return (
    <InvitationChrome locale={locale}>
      <InvitationClient {...data} />
    </InvitationChrome>
  );
}
