"use client";

import { useRef, useSyncExternalStore } from "react";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function computeTimeLeft(target: Date): TimeLeft {
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isPast: false,
  };
}

function isEqual(a: TimeLeft, b: TimeLeft): boolean {
  return (
    a.days === b.days &&
    a.hours === b.hours &&
    a.minutes === b.minutes &&
    a.seconds === b.seconds &&
    a.isPast === b.isPast
  );
}

const SERVER_SNAPSHOT: TimeLeft = { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };

function subscribe(callback: () => void) {
  const id = setInterval(callback, 1000);
  return () => clearInterval(id);
}

/** Ticking countdown to a target ISO date string. SSR-safe via useSyncExternalStore. */
export function useCountdown(targetIso: string): TimeLeft {
  const targetRef = useRef<Date>(undefined);
  if (!targetRef.current || targetRef.current.getTime() !== new Date(targetIso).getTime()) {
    targetRef.current = new Date(targetIso);
  }
  const cachedRef = useRef<TimeLeft>(SERVER_SNAPSHOT);

  return useSyncExternalStore(
    subscribe,
    () => {
      const next = computeTimeLeft(targetRef.current!);
      // return the cached reference when values are unchanged to avoid infinite re-renders
      if (!isEqual(cachedRef.current, next)) {
        cachedRef.current = next;
      }
      return cachedRef.current;
    },
    () => SERVER_SNAPSHOT
  );
}
