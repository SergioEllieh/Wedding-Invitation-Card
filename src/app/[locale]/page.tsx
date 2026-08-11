/**
 * Fallback for /<locale> with no guest slug. Real traffic always arrives via
 * a personalized link (/<locale>/<slug>) shared over WhatsApp — this route
 * just avoids a hard 404 for anyone who strips the slug off the URL.
 */
export default function LocaleIndexPage() {
  return (
    <main className="flex min-h-[100svh] items-center justify-center bg-ink px-6 text-center text-paper">
      <p className="font-display text-2xl">
        Please use the personal invitation link you received.
      </p>
    </main>
  );
}
