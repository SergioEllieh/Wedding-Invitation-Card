"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAudio } from "@/context/AudioProvider";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";
import HeroBackground from "./HeroBackground";

/**
 * Full-screen landing. The wax-seal button is the signature moment: tapping
 * it (a) unlocks + starts background audio (must be a direct user gesture),
 * (b) plays the "seal-crack" animation, then (c) reveals the rest of the
 * invitation. There is no "Next" button anywhere else in the site — this
 * is the one deliberate gate, everything after is scroll-only.
 */
export default function Hero({
  couple,
  backgroundSrc,
  onOpen,
}: {
  couple: CoupleSettings;
  backgroundSrc: string;
  onOpen: () => void;
}) {
  const [isOpening, setIsOpening] = useState(false);
  const { unlockAndPlay } = useAudio();
  const t = useTranslations();

  function handleTapToOpen() {
    if (isOpening) return;
    setIsOpening(true);
    unlockAndPlay();
    window.setTimeout(onOpen, 750); // matches the seal-crack animation duration
  }

  return (
    <section className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-6 text-center text-paper">
      <HeroBackground imageSrc={backgroundSrc} isOpening={isOpening} />

      <motion.div
        className="relative z-10 flex flex-col items-center gap-6"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <AnimatePresence>
          {!isOpening && (
            <motion.button
              type="button"
              onClick={handleTapToOpen}
              exit={{ opacity: 0 }}
              className="group relative mt-6 flex h-24 w-24 items-center justify-center rounded-full border border-brass/70"
              aria-label={t("hero.tapToOpen")}
            >
              <span aria-hidden>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor" className="text-brass">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </span>
              <span className="absolute -bottom-8 whitespace-nowrap text-xs uppercase tracking-widest2 text-brass-light">
                {t("hero.tapToOpen")}
              </span>
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {isOpening && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-x-0 bottom-16 z-20 flex flex-col items-center text-brass-light"
          >
            <p className="text-[11px] uppercase tracking-widest2">Scroll</p>
            <motion.div
              className="mt-1"
              animate={{ y: [0, 6, 0], opacity: [0.35, 1, 0.35] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
              aria-hidden
            >
              <svg width="42" height="28" viewBox="0 0 42 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M6 8L21 20L36 8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
