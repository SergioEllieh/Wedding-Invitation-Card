"use client";

import { Music2 } from "lucide-react";
import { useAudio } from "@/context/AudioProvider";

export default function MusicToggle() {
  const { hasMusic, isPlaying, toggle, isUnlocked } = useAudio();

  if (!hasMusic || !isUnlocked) return null; // stays hidden until the landing "Tap to Open" gesture

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isPlaying ? "Pause music" : "Play music"}
      title={isPlaying ? "Pause music" : "Play music"}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-brass/40 bg-paper/80 text-brass-dark backdrop-blur transition hover:bg-paper"
    >
      <span className="relative flex h-[18px] w-[18px] items-center justify-center">
        <Music2 size={18} />
        {!isPlaying && (
          <span
            aria-hidden
            className="pointer-events-none absolute h-px w-6 rotate-[-45deg] bg-current"
          />
        )}
      </span>
    </button>
  );
}
