"use client";

import Image from "next/image";
import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";
import { storagePublicUrl } from "@/lib/supabase/storage";

export default function CoupleSection({ couple }: { couple: CoupleSettings }) {
  const t = useTranslations();

  return (
    <section className="px-6 py-24 text-center text-ink-700">
      <SectionReveal className="mx-auto flex max-w-2xl flex-col items-center">
        <p className="eyebrow">{t("couple.eyebrow")}</p>

        {couple.couple_photo_path && (
          <div className="relative mt-8 aspect-[4/5] w-full max-w-sm overflow-hidden rounded-[2rem] border border-brass/30">
            <Image
              src={storagePublicUrl("media", couple.couple_photo_path)}
              alt={`${couple.bride_name} & ${couple.groom_name}`}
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

        <h2 className="mt-10 flex flex-col items-center gap-1 font-script text-4xl italic text-brass-dark sm:text-5xl">
          <span>{couple.groom_name}</span>
          <span className="text-2xl not-italic text-ink-500/60 sm:text-3xl">&amp;</span>
          <span>{couple.bride_name}</span>
        </h2>

        <p className="mt-8 max-w-md font-body text-base text-ink-500/80 sm:text-lg">
          {t("couple.inviteMessage")}
        </p>

        <div className="mt-8 w-full max-w-3xl text-center">
          <div className="flex items-center gap-4" aria-hidden>
            <div className="h-1 flex-1 rounded-full bg-brass-dark/80" />
            <span className="font-display text-3xl uppercase tracking-[0.2em] text-brass-dark sm:text-4xl">
              Friday
            </span>
            <div className="h-1 flex-1 rounded-full bg-brass-dark/80" />
          </div>

          <p className="mt-5 flex items-center justify-center gap-5 font-display text-4xl uppercase tracking-[0.12em] text-ink-700 sm:gap-8 sm:text-5xl">
            <span>17</span>
            <span className="text-brass-dark/80">|</span>
            <span>07</span>
            <span className="text-brass-dark/80">|</span>
            <span>2027</span>
          </p>
        </div>
      </SectionReveal>
    </section>
  );
}
