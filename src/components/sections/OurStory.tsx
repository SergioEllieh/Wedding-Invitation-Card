"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import type { WeddingContent } from "@/lib/weddingContent";

const HELLO_DATE_PLACEHOLDER = "Date coming later";

const milestones = [
  { title: "Hello", imageKey: "hello", date: "31 May 2024", x: 151, y: 108, side: "left", offset: "", position: "left-0" },
  { title: "First Date", imageKey: "firstDate", date: "8 June 2024", x: 196, y: 238, side: "right", offset: "pl-6", position: "right-[-0.25rem]" },
  { title: "Proposal", imageKey: "proposal", date: "14 June 2025", x: 120, y: 392, side: "left", offset: "pr-6", position: "left-[-0.75rem]" },
  { title: "Engagement", imageKey: "engagement", date: "5 July 2025", x: 172, y: 548, side: "right", offset: "", position: "right-0" },
] as const;

const path =
  "M160 38 C160 55 160 62 151 71 C130 82 126 98 151 108 C184 119 220 151 196 238 C176 306 107 311 120 392 C128 454 208 460 172 548";

/** A floral, scroll-drawn path for the couple's milestones. */
export default function OurStory({ imageSources, content }: { imageSources: Record<(typeof milestones)[number]["imageKey"], string>; content: WeddingContent["story"] }) {
  const shouldReduceMotion = useReducedMotion();
  const reveal = shouldReduceMotion ? false : { opacity: 0, y: 20 };
  const visible = { opacity: 1, y: 0 };

  return (
    <section className="overflow-hidden px-6 py-24 text-center text-ink-700" aria-labelledby="our-story-heading">
      <motion.div
        className="mx-auto max-w-md"
        initial={reveal}
        whileInView={visible}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2 id="our-story-heading" className="section-heading">
          {content.heading}
        </h2>
        <div className="divider-vine my-6" />
      </motion.div>

      <div className="relative mx-auto mt-12 h-[45rem] w-full max-w-md" aria-label="Our story timeline">
        <svg
          className="absolute inset-0 h-full w-full overflow-visible text-brass"
          viewBox="0 0 320 590"
          fill="none"
          aria-hidden="true"
          preserveAspectRatio="xMidYMid meet"
        >
          <motion.g
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.82 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "160px 38px" }}
          >
            <path d="M160 38 C148 29 148 11 160 7 C172 11 172 29 160 38Z" stroke="currentColor" strokeWidth="1.15" />
            <path d="M160 38 C147 40 133 29 137 18 C149 15 161 25 160 38Z" stroke="currentColor" strokeWidth="1.15" />
            <path d="M160 38 C169 25 183 15 193 23 C194 35 177 43 160 38Z" stroke="currentColor" strokeWidth="1.15" />
            <path d="M160 38 C177 42 184 57 175 65 C164 62 156 50 160 38Z" stroke="currentColor" strokeWidth="1.15" />
            <path d="M160 38 C151 51 137 55 129 46 C131 34 147 31 160 38Z" stroke="currentColor" strokeWidth="1.15" />
            <circle cx="160" cy="38" r="2.4" fill="currentColor" />
          </motion.g>
          <motion.path
            d={path}
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            initial={shouldReduceMotion ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
          />
          {milestones.filter((_, index) => content.items[index]?.show).map((milestone, index) => (
            <motion.circle
              key={milestone.title}
              cx={milestone.x}
              cy={milestone.y}
              r="4"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="3"
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.35 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, delay: 0.5 + index * 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: `${milestone.x}px ${milestone.y}px` }}
            />
          ))}
        </svg>

        {milestones.filter((_, index) => content.items[index]?.show).map((milestone, index) => {
          const item = content.items[milestones.indexOf(milestone)]!;
          return (
          <motion.div
            key={`${milestone.imageKey}-${item.title}`}
            className={`absolute w-[calc(50%-1.25rem)] ${milestone.side === "left" ? "text-right" : "text-left"} ${milestone.position} ${milestone.offset}`}
            style={{ top: `${(milestone.y / 590) * 100}%`, transform: "translateY(-50%)" }}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={visible}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, delay: 0.55 + index * 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className={`absolute bottom-full h-24 w-24 sm:h-28 sm:w-28 ${milestone.title === "Hello" ? "-bottom-[10px] h-16 w-28 right-[10px] sm:h-20 sm:w-32" : milestone.title === "Proposal" ? "mb-2 right-[12px] overflow-hidden" : "mb-2 left-4"}`}>
              <Image src={imageSources[milestone.imageKey]} alt={`${item.title} memory`} fill sizes="(max-width: 640px) 96px, 112px" className={`object-contain mix-blend-multiply ${milestone.title === "Proposal" ? "scale-110" : ""}`} />
            </div>
            {item.title ? <h3 className="font-display text-xl text-ink-700 sm:text-2xl">{item.title}</h3> : null}
            {item.date ? <p className="mt-1 font-script text-lg italic text-brass-dark sm:text-xl">{item.date}</p> : null}
          </motion.div>
        ); })}
      </div>
    </section>
  );
}