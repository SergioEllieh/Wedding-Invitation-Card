"use client";

import Image from "next/image";
import SectionReveal from "@/components/ui/SectionReveal";
import ScratchDate from "@/components/sections/ScratchDate";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";
import type { WeddingContent } from "@/lib/weddingContent";

function titleCase(value: string) {
  return value.replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase());
}

function formatSlugName(slug: string) {
  const parts = slug.split("-").filter(Boolean);
  const [firstName, secondName, familyName] = parts;

  if (firstName && secondName && familyName && parts.length === 3 && !parts.includes("and")) {
    return `${titleCase(firstName)} and ${titleCase(secondName)} ${titleCase(familyName)}`;
  }

  return parts.map((part) => (part === "and" ? part : titleCase(part))).join(" ");
}

export default function CoupleSection({
  couple,
  inviteSlug,
  photoSrc,
  content,
}: {
  couple: CoupleSettings;
  inviteSlug: string;
  photoSrc: string | null;
  content: WeddingContent;
}) {
  const invitationName = formatSlugName(inviteSlug);
  const isPersonalizedLayout = content.invitation.layout === "personalized";
  const combinedInvitationLine = [content.invitation.inviteLine, content.invitation.celebrationLine]
    .filter(Boolean)
    .join(" ");

  return (
    <section className="px-6 py-24 text-center text-ink-700">
      <SectionReveal className="mx-auto flex max-w-2xl flex-col items-center">
        {content.verse.show ? <p
          dir="rtl"
          lang="ar"
          className="mb-8 max-w-sm font-script text-lg italic leading-relaxed text-ink-700 sm:max-w-md sm:text-xl"
        >
          {content.verse.text.split("\n").map((line) => <span key={line}>{line}<br /></span>)}
          — {content.verse.reference}
        </p> : null}

        {content.invitation.eyebrow ? <p className="eyebrow !text-ink-700">{content.invitation.eyebrow}</p> : null}

        {photoSrc && (
          <div className="relative mt-8 aspect-[4/5] w-full max-w-sm overflow-hidden rounded-[2rem] border border-brass/30">
            <Image
              src={photoSrc}
              alt={`${content.invitation.groomName} & ${content.invitation.brideName}`}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 480px"
            />
          </div>
        )}

        <div className="mt-10 grid w-full grid-cols-2 gap-6 text-center">
          <div>
            {content.invitation.groomParents ? <p className="font-body text-base sm:text-lg">{content.invitation.groomParents}</p> : null}
            {content.invitation.groomFamilyName ? <p className="mt-1 font-body text-sm uppercase tracking-widest2 text-ink-500/70">{content.invitation.groomFamilyName}</p> : null}
          </div>
          <div>
            {content.invitation.brideParents ? <p className="font-body text-base sm:text-lg">{content.invitation.brideParents}</p> : null}
            {content.invitation.brideFamilyName ? <p className="mt-1 font-body text-sm uppercase tracking-widest2 text-ink-500/70">{content.invitation.brideFamilyName}</p> : null}
          </div>
        </div>

        <h2 className="mt-10 flex flex-wrap items-center justify-center gap-3 font-display text-4xl italic text-brass-dark sm:text-5xl">
          <span>{content.invitation.groomName}</span>
          <span className="text-2xl not-italic text-ink-500/60 sm:text-3xl">&amp;</span>
          <span>{content.invitation.brideName}</span>
        </h2>

        <div className="mt-8 flex max-w-xl flex-col items-center font-body leading-relaxed !text-ink-700">
          {isPersonalizedLayout ? <>
            {content.invitation.inviteLine ? <p className="text-base sm:text-lg">{content.invitation.inviteLine}</p> : null}
            <p className="mt-5 max-w-full text-center font-display text-2xl italic !text-ink-700 sm:text-3xl">
              {invitationName}
            </p>
            {content.invitation.celebrationLine ? <p className="mt-5 text-base sm:text-lg">{content.invitation.celebrationLine}</p> : null}
          </> : combinedInvitationLine ? <p className="text-base sm:text-lg">{combinedInvitationLine}</p> : null}
        </div>
        {content.invitation.showDate ? <><p className="mt-4 text-center font-display text-sm tracking-[0.3em] text-brass-dark">{content.invitation.dateLabel}</p><ScratchDate weddingDate={couple.wedding_date} /></> : null}
      </SectionReveal>
    </section>
  );
}
