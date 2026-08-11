"use client";

import Image from "next/image";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";

const HERO_IMAGE = "/images/hero-bg-3.jpeg";

export default function HeroBackground({ isOpening = false }: { isOpening?: boolean }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="absolute inset-0 z-0 overflow-hidden">
      <AnimatePresence>
        <motion.div
          key={HERO_IMAGE}
          className="absolute inset-0"
          style={{ willChange: "transform, filter" }}
          initial={{ opacity: 0, scale: 1.04, x: 0, y: 0, filter: "blur(10px)" }}
          animate={
            isOpening
              ? { opacity: 1, scale: 1.15, x: 0, y: 0, filter: "blur(0px)" }
              : shouldReduceMotion
                ? { opacity: 1, scale: 1.04, x: 0, y: 0, filter: "blur(10px)" }
                : { opacity: 1, scale: [1.04, 1.1, 1.04], x: [0, -12, 0], y: [0, -8, 0], filter: "blur(10px)" }
          }
          exit={{ opacity: 0 }}
          transition={
            isOpening
              ? { duration: 0.75, ease: [0.22, 1, 0.36, 1] }
              : shouldReduceMotion
                ? { duration: 0 }
                : {
                    opacity: { duration: 1 },
                    default: { duration: 22, ease: "easeInOut", repeat: Infinity, repeatType: "loop" },
                  }
          }
        >
          <Image
            src={HERO_IMAGE}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </motion.div>
      </AnimatePresence>

      {/* Dark gradient so text stays readable over the photos */}
      <div className="absolute inset-0 bg-gradient-to-b from-ink-900/70 via-ink-900/35 to-ink-900/80" />
    </div>
  );
}
