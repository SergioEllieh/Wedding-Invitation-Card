"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";

import type { WeddingContent } from "@/lib/weddingContent";
import { storagePublicUrl } from "@/lib/supabase/storage";

type StoryItem = WeddingContent["story"]["items"][number];

export const defaultStoryPointLayouts = [
  {
    title: "Hello",
    imageKey: "hello",
    date: "31 May 2024",
    x: 151,
    y: 108,
    side: "left",
    offset: "",
    position: "left-0",
  },
  {
    title: "First Date",
    imageKey: "firstDate",
    date: "8 June 2024",
    x: 196,
    y: 238,
    side: "right",
    offset: "pl-6",
    position: "right-[-0.25rem]",
  },
  {
    title: "Proposal",
    imageKey: "proposal",
    date: "14 June 2025",
    x: 120,
    y: 392,
    side: "left",
    offset: "pr-6",
    position: "left-[-0.75rem]",
  },
  {
    title: "Engagement",
    imageKey: "engagement",
    date: "5 July 2025",
    x: 172,
    y: 548,
    side: "right",
    offset: "",
    position: "right-0",
  },
] as const;

const path =
  "M160 38 C160 55 160 62 151 71 C130 82 126 98 151 108 C184 119 220 151 196 238 C176 306 107 311 120 392 C128 454 208 460 172 548";

type LegacyStoryImageKey =
  (typeof defaultStoryPointLayouts)[number]["imageKey"];

type StoryPointLayout = {
  title: string;
  imageKey: LegacyStoryImageKey;
  x: number;
  y: number;
  side: "left" | "right";
  offset: string;
  position: string;
};

export type StoryImageKey = string;
export type StoryElement = "image" | "title" | "date";

export type StoryElementSelection = {
  storyId: string;
  element: StoryElement;
};

const maxImageOffset = 88;
const additionalPointSpacing = 146;
const baseTimelineHeight = 590;
const baseTimelineHeightRem = 45;

function additionalStoryPointLayout(index: number): StoryPointLayout {
  const x = index % 2 === 0 ? 118 : 202;
  const side = x < 160 ? "left" : "right";

  return {
    title: "Additional story",
    imageKey: "engagement",
    x,
    y: 548 + (index + 1) * additionalPointSpacing,
    side,
    offset: side === "left" ? "pr-6" : "pl-6",
    position:
      side === "left" ? "left-[-0.75rem]" : "right-[-0.25rem]",
  };
}

function storyPath(pointCount: number) {
  if (pointCount <= defaultStoryPointLayouts.length) {
    return path;
  }

  let currentX: number = defaultStoryPointLayouts.at(-1)!.x;
  let currentY: number = defaultStoryPointLayouts.at(-1)!.y;
  let extension = path;

  for (
    let index = 0;
    index < pointCount - defaultStoryPointLayouts.length;
    index += 1
  ) {
    const nextPoint = additionalStoryPointLayout(index);
    const curveDirection = index % 2 === 0 ? -1 : 1;

    extension += ` C${currentX + 38 * curveDirection} ${
      currentY + 40
    } ${nextPoint.x - 46 * curveDirection} ${
      nextPoint.y - 54
    } ${nextPoint.x} ${nextPoint.y}`;

    currentX = nextPoint.x;
    currentY = nextPoint.y;
  }

  return extension;
}

function clampElementOffset(offset: number) {
  return Math.max(-maxImageOffset, Math.min(maxImageOffset, offset));
}

export interface OurStoryRendererProps {
  heading: string;
  points: Array<
    StoryItem & {
      layout: StoryPointLayout;
      imageSrc: string;
    }
  >;
  selectedElement?: StoryElementSelection | null;
  onStoryElementSelect?: (
    storyId: string,
    element: StoryElement
  ) => void;
  onStoryElementOffsetChange?: (
    storyId: string,
    element: StoryElement,
    offsetX: number,
    offsetY: number
  ) => void;
}

/**
 * A floral, scroll-drawn path for the couple's milestones.
 *
 * The same renderer is used by both the guest invitation and the admin
 * Our Story preview so responsive behavior stays synchronized.
 */
export function OurStoryRenderer({
  heading,
  points,
  selectedElement,
  onStoryElementSelect,
  onStoryElementOffsetChange,
}: OurStoryRendererProps) {
  const shouldReduceMotion = useReducedMotion();

  const reveal = shouldReduceMotion
    ? false
    : {
        opacity: 0,
        y: 20,
      };

  const visible = {
    opacity: 1,
    y: 0,
  };

  const timelineHeight =
    baseTimelineHeight +
    Math.max(0, points.length - defaultStoryPointLayouts.length) *
      additionalPointSpacing;

  const timelineHeightStyle =
    points.length > defaultStoryPointLayouts.length
      ? {
          height: `${(
            (timelineHeight * baseTimelineHeightRem) /
            baseTimelineHeight
          ).toFixed(4)}rem`,
        }
      : undefined;

  const generatedPath = storyPath(points.length);
  const visiblePoints = points.filter((point) => point.show);

  return (
    <section
      className="overflow-hidden px-6 py-24 text-center text-ink-700"
      aria-labelledby="our-story-heading"
    >
      <motion.div
        className="mx-auto max-w-md"
        initial={reveal}
        whileInView={visible}
        viewport={{
          once: true,
          amount: 0.25,
        }}
        transition={{
          duration: 0.7,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <h2 id="our-story-heading" className="section-heading">
          {heading}
        </h2>

        <div className="divider-vine my-6" />
      </motion.div>

      <div
        className="relative mx-auto mt-12 h-[45rem] w-full max-w-md overflow-visible"
        style={timelineHeightStyle}
        aria-label="Our story timeline"
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible text-brass"
          viewBox={`0 0 320 ${timelineHeight}`}
          fill="none"
          aria-hidden="true"
          preserveAspectRatio="xMidYMin meet"
        >
          {/* Flower */}
          <motion.g
            initial={
              shouldReduceMotion
                ? false
                : {
                    opacity: 0,
                    scale: 0.82,
                  }
            }
            animate={{
              opacity: 1,
              scale: 1,
            }}
            transition={{
              duration: 0.7,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              transformOrigin: "160px 38px",
              transformBox: "view-box",
            }}
          >
            <path
              d="M160 38 C148 29 148 11 160 7 C172 11 172 29 160 38Z"
              stroke="currentColor"
              strokeWidth="1.15"
            />

            <path
              d="M160 38 C147 40 133 29 137 18 C149 15 161 25 160 38Z"
              stroke="currentColor"
              strokeWidth="1.15"
            />

            <path
              d="M160 38 C169 25 183 15 193 23 C194 35 177 43 160 38Z"
              stroke="currentColor"
              strokeWidth="1.15"
            />

            <path
              d="M160 38 C177 42 184 57 175 65 C164 62 156 50 160 38Z"
              stroke="currentColor"
              strokeWidth="1.15"
            />

            <path
              d="M160 38 C151 51 137 55 129 46 C131 34 147 31 160 38Z"
              stroke="currentColor"
              strokeWidth="1.15"
            />

            <circle
              cx="160"
              cy="38"
              r="2.4"
              fill="currentColor"
            />
          </motion.g>

          {/* Main flowing gold path */}
          <motion.path
            d={generatedPath}
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            initial={
              shouldReduceMotion
                ? false
                : {
                    pathLength: 0,
                  }
            }
            animate={{
              pathLength: 1,
            }}
            transition={{
              duration: 1.8,
              ease: [0.22, 1, 0.36, 1],
            }}
          />

          {/* Story dots */}
          {visiblePoints.map(({ layout }, index) => (
            <motion.circle
              key={`${layout.title}-${layout.x}-${layout.y}-${index}`}
              cx={layout.x}
              cy={layout.y}
              r="4"
              fill="currentColor"
              stroke="currentColor"
              strokeWidth="3"
              initial={
                shouldReduceMotion
                  ? false
                  : {
                      opacity: 0,
                      scale: 0.35,
                    }
              }
              animate={{
                opacity: 1,
                scale: 1,
              }}
              transition={{
                duration: 0.45,
                delay: 0.5 + index * 0.24,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                transformOrigin: `${layout.x}px ${layout.y}px`,
                transformBox: "view-box",
              }}
            />
          ))}
        </svg>

        {visiblePoints.map(
          ({ layout, imageSrc, ...item }, index) => {
            const imageId = item.id ?? layout.imageKey;

            const imageOffsetX = item.imageOffsetX ?? 0;
            const imageOffsetY = item.imageOffsetY ?? 0;

            const titleOffsetX = item.titleOffsetX ?? 0;
            const titleOffsetY = item.titleOffsetY ?? 0;

            const dateOffsetX = item.dateOffsetX ?? 0;
            const dateOffsetY = item.dateOffsetY ?? 0;

            const isEditable = Boolean(
              onStoryElementSelect &&
                onStoryElementOffsetChange
            );

            const isSelected = (element: StoryElement) =>
              selectedElement?.storyId === imageId &&
              selectedElement.element === element;

            const imageClassName = `absolute bottom-full h-24 w-24 sm:h-28 sm:w-28 ${
              layout.title === "Hello"
                ? "-bottom-[10px] h-16 w-28 right-[10px] sm:h-20 sm:w-32"
                : layout.title === "Proposal"
                ? "mb-2 right-[12px] overflow-hidden"
                : "mb-2 left-4"
            }`;

            const image = (
              <Image
                src={imageSrc}
                alt={`${item.title} memory`}
                fill
                sizes="(max-width: 640px) 96px, 112px"
                className={`object-contain mix-blend-multiply ${
                  layout.title === "Proposal"
                    ? "scale-110"
                    : ""
                }`}
              />
            );

            return (
              <motion.div
                key={imageId}
                className={`absolute w-[calc(50%-1.25rem)] ${
                  layout.side === "left"
                    ? "text-right"
                    : "text-left"
                } ${layout.position} ${layout.offset}`}
                style={{
                  top: `${
                    (layout.y / timelineHeight) * 100
                  }%`,
                  transform: "translateY(-50%)",
                }}
                initial={
                  shouldReduceMotion
                    ? false
                    : {
                        opacity: 0,
                        y: 14,
                      }
                }
                whileInView={visible}
                viewport={{
                  once: true,
                  amount: 0.3,
                }}
                transition={{
                  duration: 0.6,
                  delay: 0.55 + index * 0.24,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                {isEditable ? (
                  <motion.div
                    className={`${imageClassName} touch-none cursor-grab select-none outline outline-1 outline-transparent active:cursor-grabbing ${
                      isSelected("image")
                        ? "outline-brass outline-offset-2"
                        : ""
                    }`}
                    style={{
                      x: imageOffsetX,
                      y: imageOffsetY,
                    }}
                    drag
                    dragMomentum={false}
                    dragElastic={0}
                    onPointerDown={() =>
                      onStoryElementSelect!(
                        imageId,
                        "image"
                      )
                    }
                    onDragEnd={(_, info) =>
                      onStoryElementOffsetChange!(
                        imageId,
                        "image",
                        clampElementOffset(
                          imageOffsetX + info.offset.x
                        ),
                        clampElementOffset(
                          imageOffsetY + info.offset.y
                        )
                      )
                    }
                  >
                    {image}
                  </motion.div>
                ) : (
                  <div
                    className={imageClassName}
                    style={{
                      transform:
                        imageOffsetX || imageOffsetY
                          ? `translate(${imageOffsetX}px, ${imageOffsetY}px)`
                          : undefined,
                    }}
                  >
                    {image}
                  </div>
                )}

                {item.showTitle && item.title ? (
                  isEditable ? (
                    <motion.h3
                      className={`touch-none cursor-grab select-none font-display text-xl text-ink-700 outline outline-1 outline-transparent active:cursor-grabbing sm:text-2xl ${
                        isSelected("title")
                          ? "outline-brass outline-offset-2"
                          : ""
                      }`}
                      style={{
                        x: titleOffsetX,
                        y: titleOffsetY,
                      }}
                      drag
                      dragMomentum={false}
                      dragElastic={0}
                      onPointerDown={() =>
                        onStoryElementSelect!(
                          imageId,
                          "title"
                        )
                      }
                      onDragEnd={(_, info) =>
                        onStoryElementOffsetChange!(
                          imageId,
                          "title",
                          clampElementOffset(
                            titleOffsetX + info.offset.x
                          ),
                          clampElementOffset(
                            titleOffsetY + info.offset.y
                          )
                        )
                      }
                    >
                      {item.title}
                    </motion.h3>
                  ) : (
                    <h3
                      className="font-display text-xl text-ink-700 sm:text-2xl"
                      style={{
                        transform:
                          titleOffsetX || titleOffsetY
                            ? `translate(${titleOffsetX}px, ${titleOffsetY}px)`
                            : undefined,
                      }}
                    >
                      {item.title}
                    </h3>
                  )
                ) : null}

                {item.date ? (
                  isEditable ? (
                    <motion.p
                      className={`mt-1 touch-none cursor-grab select-none font-script text-lg italic text-brass-dark outline outline-1 outline-transparent active:cursor-grabbing sm:text-xl ${
                        isSelected("date")
                          ? "outline-brass outline-offset-2"
                          : ""
                      }`}
                      style={{
                        x: dateOffsetX,
                        y: dateOffsetY,
                      }}
                      drag
                      dragMomentum={false}
                      dragElastic={0}
                      onPointerDown={() =>
                        onStoryElementSelect!(
                          imageId,
                          "date"
                        )
                      }
                      onDragEnd={(_, info) =>
                        onStoryElementOffsetChange!(
                          imageId,
                          "date",
                          clampElementOffset(
                            dateOffsetX + info.offset.x
                          ),
                          clampElementOffset(
                            dateOffsetY + info.offset.y
                          )
                        )
                      }
                    >
                      {item.date}
                    </motion.p>
                  ) : (
                    <p
                      className="mt-1 font-script text-lg italic text-brass-dark sm:text-xl"
                      style={{
                        transform:
                          dateOffsetX || dateOffsetY
                            ? `translate(${dateOffsetX}px, ${dateOffsetY}px)`
                            : undefined,
                      }}
                    >
                      {item.date}
                    </p>
                  )
                ) : null}
              </motion.div>
            );
          }
        )}
      </div>
    </section>
  );
}

export default function OurStory({
  imageSources,
  content,
  selectedElement,
  onStoryElementSelect,
  onStoryElementOffsetChange,
}: {
  imageSources: Record<
    LegacyStoryImageKey,
    string
  >;
  content: WeddingContent["story"];
  selectedElement?: StoryElementSelection | null;
  onStoryElementSelect?: (
    storyId: string,
    element: StoryElement
  ) => void;
  onStoryElementOffsetChange?: (
    storyId: string,
    element: StoryElement,
    offsetX: number,
    offsetY: number
  ) => void;
}) {
  const points = content.items.map(
    (item, index) => {
      const layout =
        index < defaultStoryPointLayouts.length
          ? defaultStoryPointLayouts[index]!
          : additionalStoryPointLayout(
              index - defaultStoryPointLayouts.length
            );

      const imageKey =
        item.imageKey as
          | LegacyStoryImageKey
          | undefined;

      return {
        ...item,
        layout,
        imageSrc: item.imagePath
          ? storagePublicUrl(
              item.imageBucket ??
                "wedding-images",
              item.imagePath
            )
          : imageSources[
              imageKey ?? layout.imageKey
            ],
      };
    }
  );

  return (
    <OurStoryRenderer
      heading={content.heading}
      points={points}
      selectedElement={selectedElement}
      onStoryElementSelect={
        onStoryElementSelect
      }
      onStoryElementOffsetChange={
        onStoryElementOffsetChange
      }
    />
  );
}