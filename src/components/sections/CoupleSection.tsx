"use client";

import Image from "next/image";
import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";
import { storagePublicUrl } from "@/lib/supabase/storage";

export default function CoupleSection({ couple }: { couple: CoupleSettings }) {
  const t = useTranslations();

  return (
    <section className="bg-ink px-6 py-24 text-center text-paper">
      <SectionReveal className="mx-auto flex max-w-2xl flex-col items-center">
        <p className="eyebrow text-brass-light">{t("couple.eyebrow")}</p>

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

        <h2 className="mt-8 font-script text-4xl italic text-brass-light sm:text-5xl">
          {couple.bride_name} &amp; {couple.groom_name}
        </h2>
      </SectionReveal>
    </section>
  );
}
