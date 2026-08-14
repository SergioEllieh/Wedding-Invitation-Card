import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { defaultLocale } from "@/lib/i18n/config";
import { getInvitationData } from "@/lib/supabase/invitation";
import { storagePublicUrl } from "@/lib/supabase/storage";
import { InvitationChrome } from "@/components/InvitationChrome";
import InvitationClient from "@/components/InvitationClient";

export const revalidate = 0;

const SITE_URL = "https://nemer-thouraya.vercel.app";

type InvitePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: InvitePageProps): Promise<Metadata> {
  const { slug } = await params;

  const invitationUrl =
    `${SITE_URL}/invite/${encodeURIComponent(slug)}`;

  /*
   * Load the invitation so the metadata can use the social preview image
   * selected from Admin -> Edit Images.
   */
  const data = await getInvitationData(slug);

  const socialPreview = data?.images.find(
    (image) => image.key === "social_preview",
  );

  /*
   * If an admin-uploaded social preview exists, use its public Supabase
   * Storage URL. Otherwise fall back to the existing favicon.
   */
  const previewImageUrl = socialPreview
    ? storagePublicUrl(
        socialPreview.storage_bucket,
        socialPreview.storage_path,
      )
    : `${SITE_URL}/wedding-preview.jpg`;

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
          url: previewImageUrl,
          width: 1200,
          height: 630,
          alt: "Nemer & Thouraya Wedding Invitation",
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: "Nemer & Thouraya",
      description: "You are invited to celebrate with us.",
      images: [previewImageUrl],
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