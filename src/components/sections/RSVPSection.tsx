"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";
import type { Guest, Rsvp, RsvpStatus } from "@/lib/types";

export default function RSVPSection({
  guest,
  initialRsvp,
}: {
  guest: Guest;
  initialRsvp: Rsvp | null;
}) {
  const [rsvp, setRsvp] = useState<Rsvp | null>(initialRsvp);
  const [isEditing, setIsEditing] = useState(!initialRsvp);

  const hasResponded = rsvp && rsvp.status !== "pending";

  if (hasResponded && !isEditing) {
    return (
      <ConfirmationView
        rsvp={rsvp!}
        onEdit={() => setIsEditing(true)}
      />
    );
  }

  return (
    <RsvpForm
      guest={guest}
      initialRsvp={rsvp}
      onSaved={(saved) => {
        setRsvp(saved);
        setIsEditing(false);
      }}
    />
  );
}

function ConfirmationView({ rsvp, onEdit }: { rsvp: Rsvp; onEdit: () => void }) {
  const t = useTranslations();
  return (
    <section id="rsvp" className="px-6 py-24 text-center">
      <SectionReveal className="mx-auto max-w-lg">
        <p className="eyebrow">{t("rsvp.eyebrow")}</p>
        <h2 className="section-heading mt-3">{t("rsvp.confirmationTitle")}</h2>
        <div className="divider-vine my-6" />
        <p className="font-body text-base text-ink-500">
          {rsvp.status === "yes" ? t("rsvp.confirmationYes") : t("rsvp.confirmationNo")}
        </p>
        <button
          type="button"
          onClick={onEdit}
          className="mt-8 text-sm font-medium text-brass-dark underline underline-offset-4"
        >
          {t("rsvp.editCta")}
        </button>
      </SectionReveal>
    </section>
  );
}

function RsvpForm({
  guest,
  initialRsvp,
  onSaved,
}: {
  guest: Guest;
  initialRsvp: Rsvp | null;
  onSaved: (rsvp: Rsvp) => void;
}) {
  const t = useTranslations();
  const [status, setStatus] = useState<RsvpStatus>(initialRsvp?.status ?? "pending");
  const [attendingCount, setAttendingCount] = useState(initialRsvp?.attending_count || 1);
  const [guestNames, setGuestNames] = useState<string[]>(initialRsvp?.guest_names ?? []);
  const [nameDraft, setNameDraft] = useState("");
  const [message, setMessage] = useState(initialRsvp?.message ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function selectStatus(next: RsvpStatus) {
    setStatus(next);
    setError(null);
    if (next === "no") {
      setAttendingCount(0);
      setGuestNames([]);
    } else if (attendingCount === 0) {
      setAttendingCount(1);
    }
  }

  function addName() {
    const name = nameDraft.trim();
    if (!name) return;
    if (guestNames.length >= guest.max_guests) return;
    setGuestNames((names) => [...names, name]);
    setNameDraft("");
  }

  function removeName(index: number) {
    setGuestNames((names) => names.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === "pending") return;
    if (status === "yes" && attendingCount > guest.max_guests) {
      setError(t("rsvp.maxExceeded").replace("{max}", String(guest.max_guests)));
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invite_slug: guest.invite_slug,
          status,
          attending_count: status === "yes" ? attendingCount : 0,
          guest_names: status === "yes" ? guestNames : [],
          message: message || null,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? "Failed to submit RSVP");
      }

      const saved: Rsvp = await res.json();
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section id="rsvp" className="px-6 py-24">
      <SectionReveal className="mx-auto max-w-lg text-center">
        <p className="eyebrow">{t("rsvp.eyebrow")}</p>
        <h2 className="section-heading mt-3">{t("rsvp.heading")}</h2>
        <div className="divider-vine my-6" />

        <form onSubmit={handleSubmit} className="mt-8 space-y-6 text-start">
          <div className="flex justify-center gap-4">
            <ChoiceButton active={status === "yes"} onClick={() => selectStatus("yes")}>
              {t("rsvp.yes")}
            </ChoiceButton>
            <ChoiceButton active={status === "no"} onClick={() => selectStatus("no")}>
              {t("rsvp.no")}
            </ChoiceButton>
          </div>

          {status === "yes" && (
            <div className="space-y-6">
              <label className="block">
                <span className="mb-2 block text-xs uppercase tracking-widest2 text-brass-dark">
                  {t("rsvp.guestCountLabel")}
                </span>
                <input
                  type="number"
                  min={1}
                  max={guest.max_guests}
                  value={attendingCount}
                  onChange={(e) =>
                    setAttendingCount(
                      Math.min(guest.max_guests, Math.max(1, Number(e.target.value)))
                    )
                  }
                  className="w-full rounded-lg border border-brass/40 bg-white px-4 py-3 font-body focus-visible:outline-none"
                />
              </label>

              <div>
                <span className="mb-2 block text-xs uppercase tracking-widest2 text-brass-dark">
                  {t("rsvp.guestNamesLabel")}
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addName();
                      }
                    }}
                    placeholder={t("rsvp.guestNamesPlaceholder")}
                    className="w-full rounded-lg border border-brass/40 bg-white px-4 py-3 font-body focus-visible:outline-none"
                  />
                </div>
                {guestNames.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {guestNames.map((name, i) => (
                      <li
                        key={`${name}-${i}`}
                        className="flex items-center gap-2 rounded-full bg-brass/10 px-3 py-1 text-sm"
                      >
                        {name}
                        <button
                          type="button"
                          onClick={() => removeName(i)}
                          aria-label="Remove"
                          className="text-brass-dark"
                        >
                          &times;
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <label className="block">
            <span className="mb-2 block text-xs uppercase tracking-widest2 text-brass-dark">
              {t("rsvp.messageLabel")}
            </span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              className="w-full rounded-lg border border-brass/40 bg-white px-4 py-3 font-body focus-visible:outline-none"
            />
          </label>

          {error && <p className="text-sm text-signet">{error}</p>}

          <button
            type="submit"
            disabled={status === "pending" || isSubmitting}
            className="w-full rounded-full bg-brass px-6 py-4 text-sm uppercase tracking-widest2 text-ink-900 transition disabled:opacity-40"
          >
            {isSubmitting ? "…" : initialRsvp ? t("rsvp.update") : t("rsvp.submit")}
          </button>
        </form>
      </SectionReveal>
    </section>
  );
}

function ChoiceButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-6 py-3 text-sm font-medium transition ${
        active
          ? "border-brass bg-brass text-ink-900"
          : "border-brass/40 text-ink-500 hover:border-brass"
      }`}
    >
      {children}
    </button>
  );
}
