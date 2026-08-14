"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pointer } from "lucide-react";

type ScratchCircleProps = {
  value: string;
  ariaLabel: string;
  onReveal: () => void;
  completed: boolean;
  revealThreshold?: number;
};

type Point = {
  x: number;
  y: number;
};

type BurstParticle = {
  id: number;
  x: number;
  y: number;
  rotate: number;
  size: number;
  duration: number;
  delay: number;
  color: string;
  kind: "rect" | "dot" | "spark";
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function createBurstParticles(count: number): BurstParticle[] {
  const colors = ["#D4AF37", "#C9A84C", "#E8D5B7", "#F4EDE2"];

  return Array.from({ length: count }, (_, index) => {
    const angle =
      (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.22;

    const distance = 74 + Math.random() * 86;
    const verticalLift = 24 + Math.random() * 72;

    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance - verticalLift;

    const random = Math.random();

    const kind: BurstParticle["kind"] =
      random < 0.42 ? "rect" : random < 0.82 ? "dot" : "spark";

    return {
      id: index,
      x,
      y,
      rotate: (Math.random() - 0.5) * 220,
      size:
        kind === "dot"
          ? 4 + Math.random() * 4
          : 5 + Math.random() * 5,
      duration: 1.45 + Math.random() * 0.75,
      delay: Math.random() * 0.14,
      color: colors[index % colors.length] ?? "#D4AF37",
      kind,
    };
  });
}

function ScratchCircle({
  value,
  ariaLabel,
  onReveal,
  completed,
  revealThreshold = 0.7,
}: ScratchCircleProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isPointerDownRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<Point | null>(null);
  const drawCountRef = useRef(0);
  const notifiedRef = useRef(false);

  const [isRevealed, setIsRevealed] = useState(completed);

  const paintCoating = useCallback(
    (ctx: CanvasRenderingContext2D, size: number) => {
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, size, size);

      const center = size / 2;
      const radius = center - 1;

      const gradient = ctx.createRadialGradient(
        center * 0.8,
        center * 0.72,
        size * 0.12,
        center,
        center,
        radius,
      );

      gradient.addColorStop(0, "#FAE9B7");
      gradient.addColorStop(0.35, "#E2C771");
      gradient.addColorStop(0.68, "#C9A84C");
      gradient.addColorStop(1, "#A47F2B");

      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      const sheen = ctx.createLinearGradient(0, 0, size, size);

      sheen.addColorStop(0, "rgba(255,255,255,0.28)");
      sheen.addColorStop(0.4, "rgba(255,255,255,0.06)");
      sheen.addColorStop(1, "rgba(116,83,20,0.15)");

      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = sheen;
      ctx.fill();

      ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(255,245,220,0.42)";

      ctx.beginPath();
      ctx.arc(center, center, radius - 0.8, 0, Math.PI * 2);
      ctx.stroke();
    },
    [],
  );

  const clearCoating = useCallback(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }, []);

  const reveal = useCallback(() => {
    if (notifiedRef.current) return;

    notifiedRef.current = true;

    setIsRevealed(true);
    clearCoating();
    onReveal();
  }, [clearCoating, onReveal]);

  const checkRevealProgress = useCallback(() => {
    const canvas = canvasRef.current;

    if (!canvas || notifiedRef.current) return;

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    const image = ctx.getImageData(
      0,
      0,
      width,
      height,
    ).data;

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2;

    const step = Math.max(
      2,
      Math.floor((window.devicePixelRatio || 1) * 2),
    );

    let transparentSamples = 0;
    let totalSamples = 0;

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const dx = x - centerX;
        const dy = y - centerY;

        if (dx * dx + dy * dy > radius * radius) {
          continue;
        }

        totalSamples += 1;

        const alpha =
          image[(y * width + x) * 4 + 3] ?? 255;

        if (alpha < 24) {
          transparentSamples += 1;
        }
      }
    }

    if (totalSamples === 0) return;

    if (
      transparentSamples / totalSamples >=
      revealThreshold
    ) {
      reveal();
    }
  }, [reveal, revealThreshold]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();

    const size = Math.max(
      1,
      Math.round(Math.min(rect.width, rect.height)),
    );

    const ratio = window.devicePixelRatio || 1;

    canvas.width = Math.round(size * ratio);
    canvas.height = Math.round(size * ratio);

    const ctx = canvas.getContext("2d", {
      willReadFrequently: true,
    });

    if (!ctx) return;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    paintCoating(ctx, size);

    if (isRevealed) {
      clearCoating();
    }
  }, [clearCoating, isRevealed, paintCoating]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    resizeCanvas();

    const observer = new ResizeObserver(() => {
      resizeCanvas();
    });

    observer.observe(canvas);

    return () => {
      observer.disconnect();
    };
  }, [resizeCanvas]);

  useEffect(() => {
    if (completed && !notifiedRef.current) {
      reveal();
    }
  }, [completed, reveal]);

  const getPoint = useCallback(
    (
      event: React.PointerEvent<HTMLCanvasElement>,
    ): Point | null => {
      const canvas = canvasRef.current;

      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      return {
        x,
        y,
      };
    },
    [],
  );

  const scratchAt = useCallback(
    (point: Point) => {
      const canvas = canvasRef.current;

      if (!canvas || notifiedRef.current) return;

      const ctx = canvas.getContext("2d", {
        willReadFrequently: true,
      });

      if (!ctx) return;

      const size = Math.max(1, canvas.clientWidth);
      const radius = clamp(size * 0.22, 18, 28);

      ctx.globalCompositeOperation =
        "destination-out";

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = radius * 2;

      const previous = lastPointRef.current;

      if (!previous) {
        ctx.beginPath();
        ctx.arc(
          point.x,
          point.y,
          radius,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      }

      lastPointRef.current = point;
      drawCountRef.current += 1;

      if (drawCountRef.current % 7 === 0) {
        checkRevealProgress();
      }
    },
    [checkRevealProgress],
  );

  function handlePointerDown(
    event: React.PointerEvent<HTMLCanvasElement>,
  ) {
    if (isRevealed) return;

    event.preventDefault();

    event.currentTarget.setPointerCapture(
      event.pointerId,
    );

    isPointerDownRef.current = true;
    activePointerIdRef.current = event.pointerId;

    const point = getPoint(event);

    if (!point) return;

    scratchAt(point);
  }

  function handlePointerMove(
    event: React.PointerEvent<HTMLCanvasElement>,
  ) {
    if (!isPointerDownRef.current) return;

    if (
      activePointerIdRef.current !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();

    const point = getPoint(event);

    if (!point) return;

    scratchAt(point);
  }

  function handlePointerEnd(
    event: React.PointerEvent<HTMLCanvasElement>,
  ) {
    if (
      activePointerIdRef.current !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();

    isPointerDownRef.current = false;
    activePointerIdRef.current = null;
    lastPointRef.current = null;

    checkRevealProgress();
  }

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLCanvasElement>,
  ) {
    if (
      event.key !== "Enter" &&
      event.key !== " "
    ) {
      return;
    }

    event.preventDefault();

    reveal();
  }

  return (
    <div className="relative isolate aspect-square w-[clamp(82px,24vw,110px)]">
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border border-brass/35 bg-gradient-to-br from-paper via-paper to-paper-dim shadow-[0_10px_24px_rgba(70,46,12,0.12)]">
        <span
          className={`font-display text-[clamp(1.35rem,3.9vw,2rem)] uppercase tracking-[0.08em] text-brass-dark transition-all duration-500 ${
            isRevealed
              ? "scale-100 opacity-100"
              : "scale-95 opacity-0"
          }`}
        >
          {value}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full touch-none rounded-full transition-opacity duration-500 ${
          isRevealed
            ? "opacity-0"
            : "opacity-100"
        }`}
        aria-label={ariaLabel}
        role="button"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}

export default function ScratchDate({
  weddingDate,
}: {
  weddingDate: string;
}) {
  const reducedMotion = useReducedMotion();

  const sectionRef =
    useRef<HTMLDivElement | null>(null);

  const [revealed, setRevealed] = useState<
    [boolean, boolean, boolean]
  >([false, false, false]);

  const [hasCelebrated, setHasCelebrated] =
    useState(false);

  const [showBurst, setShowBurst] =
    useState(false);

  const [isScrollLocked, setIsScrollLocked] =
    useState(false);

  const allRevealed = revealed.every(Boolean);

  const particles = useMemo(() => {
    if (!showBurst) return [];

    return createBurstParticles(40);
  }, [showBurst]);

  const markRevealed = useCallback(
    (index: number) => {
      setRevealed((prev) => {
        if (prev[index]) {
          return prev;
        }

        const next: [
          boolean,
          boolean,
          boolean,
        ] = [...prev];

        next[index as 0 | 1 | 2] = true;

        if (next.every(Boolean)) {
          setHasCelebrated(true);

          if (!reducedMotion) {
            setShowBurst(true);

            window.setTimeout(() => {
              setShowBurst(false);
            }, 2200);
          }
        }

        return next;
      });
    },
    [reducedMotion],
  );

  /*
   * When the Scratch Date becomes visible, first move the page so
   * the bottom edge of this section sits exactly at the bottom edge
   * of the viewport.
   *
   * Only after the browser has applied that exact scroll position
   * do we lock scrolling.
   *
   * This prevents the previous behavior where the page could freeze
   * at a slightly different position depending on how quickly the
   * guest was scrolling.
   */
  useEffect(() => {
    const section = sectionRef.current;

    if (
      !section ||
      allRevealed ||
      isScrollLocked
    ) {
      return;
    }

    let frameId: number | null = null;
    let hasTriggered = false;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          !entry?.isIntersecting ||
          hasTriggered
        ) {
          return;
        }

        hasTriggered = true;

        /*
         * Stop observing immediately so fast scrolling cannot trigger
         * the positioning logic more than once.
         */
        observer.disconnect();

        const rect =
          section.getBoundingClientRect();

        /*
         * Desired position:
         *
         * bottom of ScratchDate
         * =
         * bottom of viewport
         */
        const targetScrollY =
          window.scrollY +
          rect.bottom -
          window.innerHeight;

        window.scrollTo({
          top: Math.max(0, targetScrollY),
          behavior: "auto",
        });

        /*
         * Wait one browser frame so the exact scroll position has
         * been applied before disabling scrolling.
         */
        frameId = window.requestAnimationFrame(
          () => {
            setIsScrollLocked(true);
          },
        );
      },
      {
        threshold: 0.55,
      },
    );

    observer.observe(section);

    return () => {
      observer.disconnect();

      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [
    allRevealed,
    isScrollLocked,
  ]);

  /*
   * Prevent the guest from continuing below the Scratch Date until
   * all three circles have been revealed.
   */
  useEffect(() => {
    if (
      !isScrollLocked ||
      allRevealed
    ) {
      return;
    }

    const originalHtmlOverflow =
      document.documentElement.style.overflow;

    const originalBodyOverflow =
      document.body.style.overflow;

    document.documentElement.style.overflow =
      "hidden";

    document.body.style.overflow = "hidden";

    const preventScroll = (event: Event) => {
      event.preventDefault();
    };

    const preventKeyboardScroll = (
      event: KeyboardEvent,
    ) => {
      if (
        [
          "ArrowDown",
          "PageDown",
          "End",
          "Home",
        ].includes(event.key)
      ) {
        event.preventDefault();
      }

      if (event.key === " ") {
        const target =
          event.target as HTMLElement | null;

        const isInteractive =
          target?.tagName === "INPUT" ||
          target?.tagName === "TEXTAREA" ||
          target?.tagName === "BUTTON" ||
          target?.tagName === "SELECT";

        if (!isInteractive) {
          event.preventDefault();
        }
      }
    };

    window.addEventListener(
      "wheel",
      preventScroll,
      {
        passive: false,
      },
    );

    window.addEventListener(
      "touchmove",
      preventScroll,
      {
        passive: false,
      },
    );

    window.addEventListener(
      "keydown",
      preventKeyboardScroll,
    );

    return () => {
      document.documentElement.style.overflow =
        originalHtmlOverflow;

      document.body.style.overflow =
        originalBodyOverflow;

      window.removeEventListener(
        "wheel",
        preventScroll,
      );

      window.removeEventListener(
        "touchmove",
        preventScroll,
      );

      window.removeEventListener(
        "keydown",
        preventKeyboardScroll,
      );
    };
  }, [
    allRevealed,
    isScrollLocked,
  ]);

  /*
   * Explicitly release the scroll lock once the guest has scratched
   * all three circles.
   */
  useEffect(() => {
    if (allRevealed) {
      setIsScrollLocked(false);
    }
  }, [allRevealed]);

  const date = new Date(weddingDate);

  const day = String(
    date.getUTCDate(),
  ).padStart(2, "0");

  const month = String(
    date.getUTCMonth() + 1,
  ).padStart(2, "0");

  const year = String(
    date.getUTCFullYear(),
  );

  const weekday = date.toLocaleDateString(
    "en",
    {
      weekday: "long",
      timeZone: "UTC",
    },
  );

  /*
   * en-GB deliberately produces:
   *
   * 17 July 2027
   *
   * instead of:
   *
   * July 17, 2027
   */
  const dateLabel =
    date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

  return (
    <div
      ref={sectionRef}
      className="relative mt-8 w-full max-w-3xl overflow-x-clip text-center"
    >
      <AnimatePresence mode="wait">
        {!allRevealed ? (
          <motion.div
            key="scratch-mode"
            initial={{
              opacity: 0,
              y: 8,
              scale: 0.985,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: -6,
              scale: 0.985,
            }}
            transition={{
              duration: 0.45,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <p className="eyebrow !text-brass-dark">
              Scratch to discover the date
            </p>

            <div className="mt-6 flex items-center justify-center gap-[clamp(0.55rem,2.7vw,1.4rem)]">
              <ScratchCircle
                value={day}
                ariaLabel="Scratch to reveal wedding day"
                completed={revealed[0]}
                onReveal={() =>
                  markRevealed(0)
                }
              />

              <ScratchCircle
                value={month}
                ariaLabel="Scratch to reveal wedding month"
                completed={revealed[1]}
                onReveal={() =>
                  markRevealed(1)
                }
              />

              <ScratchCircle
                value={year}
                ariaLabel="Scratch to reveal wedding year"
                completed={revealed[2]}
                onReveal={() =>
                  markRevealed(2)
                }
              />
            </div>

            <div className="mt-6 flex flex-col items-center gap-2 text-brass-dark/85">
              <motion.div
                aria-hidden
                animate={
                  reducedMotion
                    ? undefined
                    : {
                        x: [
                          -10,
                          10,
                          -10,
                        ],
                      }
                }
                transition={
                  reducedMotion
                    ? undefined
                    : {
                        duration: 1.7,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }
                }
              >
                <Pointer
                  size={34}
                  strokeWidth={1.35}
                />
              </motion.div>

              <p className="font-body text-[11px] uppercase tracking-[0.22em] text-ink-700/75">
                Scratch all three circles to
                continue
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="revealed-mode"
            initial={{
              opacity: 0,
              y: 10,
              scale: 0.97,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            transition={{
              duration: 0.62,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <div
              className="flex items-center gap-4"
              aria-hidden
            >
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-brass-dark/70 to-brass-dark/20" />

              <span className="font-script text-4xl italic tracking-[0.12em] text-brass-dark sm:text-5xl">
                {weekday}
              </span>

              <div className="h-px flex-1 bg-gradient-to-l from-transparent via-brass-dark/70 to-brass-dark/20" />
            </div>

            <p className="mt-5 font-display text-[clamp(2rem,7.4vw,3.35rem)] font-normal uppercase tracking-[0.12em] text-brass-dark">
              {dateLabel}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showBurst && (
          <motion.div
            key="burst"
            initial={{
              opacity: 0,
            }}
            animate={{
              opacity: 1,
            }}
            exit={{
              opacity: 0,
            }}
            transition={{
              duration: 0.2,
            }}
            className="pointer-events-none absolute inset-0"
            aria-hidden
          >
            {particles.map(
              (particle) => {
                const className =
                  particle.kind === "dot"
                    ? "rounded-full"
                    : particle.kind ===
                        "spark"
                      ? "rounded-[1px]"
                      : "rounded-sm";

                return (
                  <motion.span
                    key={particle.id}
                    className={`absolute left-1/2 top-[46%] block ${className}`}
                    style={{
                      width: particle.size,
                      height:
                        particle.kind ===
                        "rect"
                          ? particle.size *
                            0.58
                          : particle.size,
                      backgroundColor:
                        particle.color,
                      boxShadow:
                        "0 0 9px rgba(212,175,55,0.28)",
                    }}
                    initial={{
                      x: 0,
                      y: 0,
                      opacity: 0,
                      scale: 0.7,
                      rotate: 0,
                    }}
                    animate={{
                      x: particle.x,
                      y: particle.y,
                      opacity: [
                        0,
                        0.96,
                        0,
                      ],
                      scale: [
                        0.75,
                        1,
                        0.84,
                      ],
                      rotate:
                        particle.rotate,
                    }}
                    transition={{
                      duration:
                        particle.duration,
                      delay:
                        particle.delay,
                      ease: [
                        0.16,
                        1,
                        0.3,
                        1,
                      ],
                    }}
                  />
                );
              },
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}