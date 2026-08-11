"use client";

import { Music2 } from "lucide-react";
import { useAudio } from "@/context/AudioProvider";
import { useTranslations } from "@/lib/i18n/I18nProvider";

export default function MusicToggle() {
  const { isPlaying, toggle, isUnlocked } = useAudio();
  const t = useTranslations();

  if (!isUnlocked) return null; // stays hidden until the landing "Tap to Open" gesture

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isPlaying ? t("music.mute") : t("music.unmute")}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-brass/40 bg-paper/80 text-brass-dark backdrop-blur transition hover:bg-paper"
    >
      <Music2 size={18} />
    </button>
  );
}
