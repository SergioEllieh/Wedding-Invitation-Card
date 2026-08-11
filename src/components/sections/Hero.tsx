"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAudio } from "@/context/AudioProvider";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";

/**
 * Full-screen landing. The wax-seal button is the signature moment: tapping
 * it (a) unlocks + starts background audio (must be a direct user gesture),
 * (b) plays the "seal-crack" animation, then (c) reveals the rest of the
 * invitation. There is no "Next" button anywhere else in the site — this
 * is the one deliberate gate, everything after is scroll-only.
 */
export default function Hero({
  couple,
  onOpen,
}: {
  couple: CoupleSettings;
  onOpen: () => void;
}) {
  const [isOpening, setIsOpening] = useState(false);
  const { unlockAndPlay } = useAudio();
  const t = useTranslations();

  const weddingDate = new Date(couple.wedding_date);
  const formattedDate = weddingDate.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  function handleTapToOpen() {
    if (isOpening) return;
    setIsOpening(true);
    unlockAndPlay();
    window.setTimeout(onOpen, 750); // matches the seal-crack animation duration
  }

  return (
    <section className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden bg-ink px-6 text-center text-paper">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,theme(colors.ink.500),theme(colors.ink.900))]" />

      <motion.div
        className="relative z-10 flex flex-col items-center gap-6"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="eyebrow text-brass-light">{t("hero.savedDate")}</p>

        <h1 className="font-display text-4xl leading-tight sm:text-5xl md:text-6xl">
          <span className="block">{couple.bride_name}</span>
          <span className="my-2 block font-script text-3xl italic text-brass-light sm:text-4xl">
            &amp;
          </span>
          <span className="block">{couple.groom_name}</span>
        </h1>

        <p className="font-body text-sm tracking-widest2 uppercase text-ink-100">
          {formattedDate}
        </p>

        <AnimatePresence>
          {!isOpening && (
            <motion.button
              type="button"
              onClick={handleTapToOpen}
              exit={{ opacity: 0 }}
              className="group relative mt-6 flex h-24 w-24 items-center justify-center rounded-full border border-brass/70"
              aria-label={t("hero.tapToOpen")}
            >
              <span
                className={isOpening ? "animate-seal-crack" : ""}
                aria-hidden
              >
                <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                  <circle cx="20" cy="20" r="19" stroke="currentColor" className="text-brass" />
                  <path
                    d="M12 20c2-4 6-4 8 0s6 4 8 0"
                    stroke="currentColor"
                    className="text-brass"
                    strokeWidth="1.5"
                  />
                </svg>
              </span>
              <span className="absolute -bottom-8 whitespace-nowrap text-xs uppercase tracking-widest2 text-brass-light">
                {t("hero.tapToOpen")}
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
