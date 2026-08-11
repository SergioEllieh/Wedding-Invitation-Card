"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";

const HERO_IMAGES = [
  "/images/hero-bg-a.jpeg",
  "/images/hero-bg-3.jpeg",
  "/images/hero-bg-c.jpeg",
];

export default function HeroBackground({ isOpening = false }: { isOpening?: boolean }) {
  const [imageIndex, setImageIndex] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const id = setInterval(() => {
      setImageIndex((i) => (i + 1) % HERO_IMAGES.length);
    }, 10000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="absolute inset-0 z-0 overflow-hidden">
      <AnimatePresence>
        <motion.div
          key={imageIndex}
          className="absolute inset-0"
          style={{ willChange: "transform" }}
          initial={{ opacity: 0, scale: 1, x: 0, y: 0 }}
          animate={
            isOpening
              ? { opacity: 1, scale: 1.15, x: 0, y: 0 }
              : shouldReduceMotion
                ? { opacity: 1, scale: 1, x: 0, y: 0 }
                : { opacity: 1, scale: [1, 1.08, 1], x: [0, -12, 0], y: [0, -8, 0] }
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
            src={HERO_IMAGES[imageIndex] as string}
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
