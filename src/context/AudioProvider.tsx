"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { storagePublicUrl } from "@/lib/supabase/storage";

const LEGACY_MUSIC_PATH = "legacy-static";

interface AudioContextValue {
  isPlaying: boolean;
  isUnlocked: boolean;
  hasMusic: boolean;
  /** Call once, from the "Tap to Open" gesture, to satisfy autoplay policies. */
  unlockAndPlay: () => void;
  toggle: () => void;
}

const AudioCtx = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children, musicPath }: { children: ReactNode; musicPath: string | null }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const musicUrl = musicPath === LEGACY_MUSIC_PATH
    ? "/audio/wedding-music.mp3"
    : musicPath
      ? storagePublicUrl("wedding-assets", musicPath)
      : null;

  const getAudio = useCallback(() => {
    if (!audioRef.current && musicUrl && typeof window !== "undefined") {
      const el = new Audio(musicUrl);
      el.loop = true;
      el.volume = 0.5;
      audioRef.current = el;
    }
    return audioRef.current;
  }, [musicUrl]);

  // Must be triggered directly by a user gesture (the "Tap to Open" tap) —
  // browsers block unprompted autoplay of audio with sound.
  const unlockAndPlay = useCallback(() => {
    const audio = getAudio();
    if (!audio) return;
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        setIsUnlocked(true);
      })
      .catch(() => {
        // Autoplay was blocked anyway; leave muted state, user can tap the toggle.
        setIsUnlocked(true);
      });
  }, [getAudio]);

  const toggle = useCallback(() => {
    const audio = getAudio();
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => undefined);
    }
  }, [getAudio, isPlaying]);

  return (
    <AudioCtx.Provider value={{ isPlaying, isUnlocked, hasMusic: Boolean(musicUrl), unlockAndPlay, toggle }}>
      {children}
    </AudioCtx.Provider>
  );
}

export function useAudio() {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error("useAudio must be used within AudioProvider");
  return ctx;
}
