import { notFound } from "next/navigation";
import { defaultLocale } from "@/lib/i18n/config";
import { getInvitationData } from "@/lib/supabase/invitation";
import { InvitationChrome } from "@/components/InvitationChrome";
import InvitationClient from "@/components/InvitationClient";

export const revalidate = 0; // always fresh — RSVP state must never be stale

/**
 * Canonical, permanent invitation URL: /invite/<invite_slug>, e.g.
 * /invite/nemer-ellieh or /invite/el-ellieh-family. The slug identifies the
 * guest/family by name — never a database id or a random token — and the
 * server resolves everything (guest, RSVP, wedding info) from it. Invitations
 * always render in English.
 */
export default async function InvitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getInvitationData(slug);
  if (!data) notFound();

  return (
    <InvitationChrome locale={defaultLocale} musicPath={data.couple.music_path}>
      <InvitationClient {...data} />
    </InvitationChrome>
  );
}
