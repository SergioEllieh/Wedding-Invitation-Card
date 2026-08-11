import { notFound } from "next/navigation";
import { getInvitationData } from "@/lib/supabase/invitation";
import InvitationClient from "@/components/InvitationClient";

export const revalidate = 0; // always fresh — RSVP state must never be stale

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const data = await getInvitationData(slug);
  if (!data) notFound();

  return <InvitationClient {...data} />;
}
