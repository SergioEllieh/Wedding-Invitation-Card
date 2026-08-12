"use client";

import { useId } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";

interface DecorativeImageSeparatorProps {
  src: string | null;
  alt?: string;
  objectPosition?: string;
}

export default function DecorativeImageSeparator({
  src,
  alt = "",
  objectPosition = "center",
}: DecorativeImageSeparatorProps) {
  const clipPathId = useId().replaceAll(":", "");
  const shouldReduceMotion = useReducedMotion();

  if (!src) return null;

  return (
    <section className="decorative-image-separator" aria-hidden={alt ? undefined : true}>
      <svg className="decorative-image-separator-clip" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={clipPathId} clipPathUnits="objectBoundingBox">
            <path d="M0,0.075 C0.18,0.015 0.34,0.105 0.55,0.055 C0.73,0.01 0.88,0.09 1,0.045 L1,0.945 C0.82,0.985 0.67,0.91 0.47,0.96 C0.28,1 0.12,0.92 0,0.97 Z" />
          </clipPath>
        </defs>
      </svg>
      <motion.div
        className="decorative-image-separator-photo"
        style={{ clipPath: `url(#${clipPathId})` }}
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 1.025 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <Image src={src} alt={alt} fill sizes="(max-width: 540px) 100vw, 540px" className="object-cover" style={{ objectPosition }} />
      </motion.div>
    </section>
  );
}