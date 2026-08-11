"use client";

import { MapPin } from "lucide-react";

export default function MapButton({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full border border-brass px-5 py-3 text-sm font-medium text-brass-dark transition hover:bg-brass hover:text-paper"
    >
      <MapPin size={16} />
      {label}
    </a>
  );
}
