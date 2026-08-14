"use client";

import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { CoupleSettings } from "@/lib/types";
import type { WeddingContent } from "@/lib/weddingContent";

export default function ThankYou({ couple, content }: { couple: CoupleSettings; content: WeddingContent["footer"] }) {

  return (
    <section className="px-6 py-32 text-center text-ink-700">
      <SectionReveal className="mx-auto max-w-lg">
        {content.heading ? <h2 className="font-display text-3xl md:text-4xl">{content.heading}</h2> : null}
        {content.message && (
          <p className="mt-6 font-body text-base opacity-80">{content.message}</p>
        )}
        {content.signature ? <p className="mt-10 font-script text-3xl italic text-brass-light">{content.signature}</p> : null}
      </SectionReveal>
    </section>
  );
}
