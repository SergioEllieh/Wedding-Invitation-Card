"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import { storagePublicUrl } from "@/lib/supabase/storage";
import type { GalleryImage } from "@/lib/types";

export default function Gallery({ images }: { images: GalleryImage[] }) {
  const t = useTranslations();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (images.length === 0) return null;

  return (
    <section className="bg-paper px-6 py-24">
      <SectionReveal className="mx-auto max-w-4xl text-center">
        <p className="eyebrow">{t("gallery.eyebrow")}</p>
        <h2 className="section-heading mt-3">{t("gallery.heading")}</h2>
        <div className="divider-vine my-6" />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              className="relative aspect-square overflow-hidden rounded-xl border border-brass/20"
            >
              <Image
                src={storagePublicUrl("gallery", image.storage_path)}
                alt={image.alt_text ?? ""}
                fill
                className="object-cover transition duration-500 hover:scale-105"
                sizes="(max-width: 640px) 50vw, 33vw"
              />
            </button>
          ))}
        </div>
      </SectionReveal>

      <AnimatePresence>
        {activeIndex !== null && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-900/90 p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveIndex(null)}
          >
            <motion.div
              className="relative aspect-[4/5] w-full max-w-md"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <Image
                src={storagePublicUrl("gallery", images[activeIndex]!.storage_path)}
                alt={images[activeIndex]!.alt_text ?? ""}
                fill
                className="object-contain"
                sizes="480px"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
