import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { defaultLocale } from "@/lib/i18n/config";
import { getInvitationData } from "@/lib/supabase/invitation";
import { InvitationChrome } from "@/components/InvitationChrome";
import InvitationClient from "@/components/InvitationClient";

export const revalidate = 0;

type InvitePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: InvitePageProps): Promise<Metadata> {
  const { slug } = await params;

  const invitationUrl =
    `https://nemer-thouraya.vercel.app/invite/${encodeURIComponent(slug)}`;

  return {
    title: "Nemer & Thouraya",
    description: "You are invited to celebrate with us.",

    alternates: {
      canonical: invitationUrl,
    },

    openGraph: {
      title: "Nemer & Thouraya",
      description: "You are invited to celebrate with us.",
      url: invitationUrl,
      type: "website",
      siteName: "Nemer & Thouraya",
      images: [
        {
          url: "/icon.svg",
          alt: "Nemer & Thouraya",
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: "Nemer & Thouraya",
      description: "You are invited to celebrate with us.",
      images: ["/icon.svg"],
    },
  };
}

/**
 * Canonical, permanent invitation URL: /invite/<invite_slug>
 */
export default async function InvitePage({
  params,
}: InvitePageProps) {
  const { slug } = await params;

  const data = await getInvitationData(slug);

  if (!data) {
    notFound();
  }

  return (
    <InvitationChrome
      locale={defaultLocale}
      musicPath={data.couple.music_path}
    >
      <InvitationClient {...data} />
    </InvitationChrome>
  );
}