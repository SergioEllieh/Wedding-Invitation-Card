"use client";

import Image from "next/image";
import SectionReveal from "@/components/ui/SectionReveal";
import ScratchDate from "@/components/sections/ScratchDate";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";
import { storagePublicUrl } from "@/lib/supabase/storage";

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
}: {
  couple: CoupleSettings;
  inviteSlug: string;
}) {
  const t = useTranslations();
  const invitationName = formatSlugName(inviteSlug);

  return (
    <section className="px-6 py-24 text-center text-ink-700">
      <SectionReveal className="mx-auto flex max-w-2xl flex-col items-center">
        <p
          dir="rtl"
          lang="ar"
          className="mb-8 max-w-sm font-script text-lg italic leading-relaxed text-ink-700 sm:max-w-md sm:text-xl"
        >
          «إِذاً لَيْسَا بَعْدُ اثْنَيْنِ بَلْ جَسَدٌ وَاحِدٌ.
          <br />
          فَالَّذِي جَمَعَهُ اللَّهُ لاَ يُفَرِّقُهُ إِنْسَانٌ»
          <br />
          — متى ١٩:٦
        </p>

        <p className="eyebrow !text-ink-700">{t("couple.eyebrow")}</p>

        {couple.couple_photo_path && (
          <div className="relative mt-8 aspect-[4/5] w-full max-w-sm overflow-hidden rounded-[2rem] border border-brass/30">
            <Image
              src={storagePublicUrl("media", couple.couple_photo_path)}
              alt={`${couple.groom_name} & ${couple.bride_name}`}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 480px"
            />
          </div>
        )}

        <div className="mt-10 grid w-full grid-cols-2 gap-6 text-center">
          <div>
            <p className="font-body text-base sm:text-lg">{t("couple.groomParents")}</p>
            <p className="mt-1 font-body text-sm uppercase tracking-widest2 text-ink-500/70">
              {t("couple.groomFamilyName")}
            </p>
          </div>
          <div>
            <p className="font-body text-base sm:text-lg">{t("couple.brideParents")}</p>
            <p className="mt-1 font-body text-sm uppercase tracking-widest2 text-ink-500/70">
              {t("couple.brideFamilyName")}
            </p>
          </div>
        </div>

        <h2 className="mt-10 flex flex-wrap items-center justify-center gap-3 font-display text-4xl italic text-brass-dark sm:text-5xl">
          <span>{couple.groom_name}</span>
          <span className="text-2xl not-italic text-ink-500/60 sm:text-3xl">&amp;</span>
          <span>{couple.bride_name}</span>
        </h2>

        <div className="mt-8 flex max-w-xl flex-col items-center font-body leading-relaxed !text-ink-700">
          <p className="text-base sm:text-lg">joyfully invite you</p>
          <p className="mt-5 max-w-full text-center font-display text-2xl italic !text-ink-700 sm:text-3xl">
            {invitationName}
          </p>
          <p className="mt-5 text-base sm:text-lg">to celebrate their wedding celebration</p>
        </div>
        <p className="mt-4 text-center font-display text-sm tracking-[0.3em] text-brass-dark">ON</p>

        <ScratchDate />
      </SectionReveal>
    </section>
  );
}
