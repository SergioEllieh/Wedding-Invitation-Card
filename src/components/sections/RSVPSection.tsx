"use client";

import {
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import SectionReveal from "@/components/ui/SectionReveal";
import { useTranslations } from "@/lib/i18n/I18nProvider";

import type {
  Guest,
  InvitedGuest,
  Rsvp,
  RsvpStatus,
} from "@/lib/types";

import type { WeddingContent } from "@/lib/weddingContent";

export default function RSVPSection({
  guest,
  invitedGuests,
  initialRsvp,
  content,
}: {
  guest: Guest;
  invitedGuests: InvitedGuest[];
  initialRsvp: Rsvp | null;
  content: WeddingContent["rsvp"];
}) {
  const [rsvp, setRsvp] =
    useState<Rsvp | null>(initialRsvp);

  const [isEditing, setIsEditing] =
    useState(!initialRsvp);

  const hasResponded =
    rsvp &&
    rsvp.status !== "pending";

  if (hasResponded && !isEditing) {
    return (
      <ConfirmationView
        rsvp={rsvp}
        onEdit={() =>
          setIsEditing(true)
        }
        content={content}
      />
    );
  }

  return (
    <RsvpForm
      guest={guest}
      invitedGuests={invitedGuests}
      initialRsvp={rsvp}
      onSaved={(saved) => {
        setRsvp(saved);
        setIsEditing(false);
      }}
      content={content}
    />
  );
}

function ConfirmationView({
  rsvp,
  onEdit,
  content,
}: {
  rsvp: Rsvp;
  onEdit: () => void;
  content: WeddingContent["rsvp"];
}) {
  return (
    <section
      id="rsvp"
      className="px-6 py-24 text-center"
    >
      <SectionReveal className="mx-auto max-w-lg">
        {content.eyebrow ? (
          <p className="eyebrow">
            {content.eyebrow}
          </p>
        ) : null}

        {content.confirmationTitle ? (
          <h2 className="section-heading mt-3">
            {content.confirmationTitle}
          </h2>
        ) : null}

        <div className="divider-vine my-6" />

        <p className="font-body text-base text-ink-500">
          {rsvp.status === "yes"
            ? content.confirmationYes
            : content.confirmationNo}
        </p>

        <button
          type="button"
          onClick={onEdit}
          className="mt-8 text-sm font-medium text-brass-dark underline underline-offset-4"
        >
          {content.editCta}
        </button>
      </SectionReveal>
    </section>
  );
}

function RsvpForm({
  guest,
  invitedGuests,
  initialRsvp,
  onSaved,
  content,
}: {
  guest: Guest;
  invitedGuests: InvitedGuest[];
  initialRsvp: Rsvp | null;
  onSaved: (rsvp: Rsvp) => void;
  content: WeddingContent["rsvp"];
}) {
  const t = useTranslations();

  const [status, setStatus] =
    useState<RsvpStatus>(
      initialRsvp?.status ?? "pending",
    );

  const [
    selectedGuestIds,
    setSelectedGuestIds,
  ] = useState<string[]>(() => {
    const allowedIds = new Set(
      invitedGuests.map(
        (invitedGuest) =>
          invitedGuest.id,
      ),
    );

    const savedIds =
      initialRsvp?.invited_guest_ids?.filter(
        (id) =>
          allowedIds.has(id),
      );

    if (savedIds?.length) {
      return savedIds;
    }

    const savedNames = new Set(
      initialRsvp?.guest_names ??
        [],
    );

    return invitedGuests
      .filter((invitedGuest) =>
        savedNames.has(
          invitedGuest.full_name,
        ),
      )
      .map(
        (invitedGuest) =>
          invitedGuest.id,
      );
  });

  const [message, setMessage] =
    useState(
      initialRsvp?.message ?? "",
    );

  const [error, setError] =
    useState<string | null>(null);

  const [
    isSubmitting,
    setIsSubmitting,
  ] = useState(false);

  function selectStatus(
    next: RsvpStatus,
  ) {
    setStatus(next);
    setError(null);

    if (next === "no") {
      setSelectedGuestIds([]);
    }
  }

  function toggleGuest(id: string) {
    setSelectedGuestIds((ids) =>
      ids.includes(id)
        ? ids.filter(
            (selectedId) =>
              selectedId !== id,
          )
        : [...ids, id],
    );
  }

  const selectedGuestNames =
    invitedGuests
      .filter((invitedGuest) =>
        selectedGuestIds.includes(
          invitedGuest.id,
        ),
      )
      .map(
        (invitedGuest) =>
          invitedGuest.full_name,
      );

  async function handleSubmit(
    e: FormEvent,
  ) {
    e.preventDefault();

    if (status === "pending") {
      return;
    }

    if (
      status === "yes" &&
      selectedGuestIds.length === 0
    ) {
      setError(
        t("rsvp.attendeeRequired"),
      );

      return;
    }

    if (
      status === "yes" &&
      selectedGuestIds.length >
        guest.max_guests
    ) {
      setError(
        t("rsvp.maxExceeded").replace(
          "{max}",
          String(
            guest.max_guests,
          ),
        ),
      );

      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const payload = {
        invite_slug:
          guest.invite_slug,

        status,

        invited_guest_ids:
          status === "yes"
            ? selectedGuestIds
            : [],

        guest_names:
          status === "yes"
            ? selectedGuestNames
            : [],

        message:
          message || null,
      };

      console.log(
        "RSVP payload:",
        payload,
      );

      const res = await fetch(
        "/api/rsvp",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(
            payload,
          ),
        },
      );

      if (!res.ok) {
        const body =
          await res
            .json()
            .catch(() => ({}));

        throw new Error(
          body?.error ??
            "Failed to submit RSVP",
        );
      }

      const saved: Rsvp =
        await res.json();

      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      id="rsvp"
      className="px-6 py-24"
    >
      <SectionReveal className="mx-auto max-w-lg text-center">
        {content.eyebrow ? (
          <p className="eyebrow">
            {content.eyebrow}
          </p>
        ) : null}

        {content.heading ? (
          <h2 className="section-heading mt-3">
            {content.heading}
          </h2>
        ) : null}

        {/*
         * Editable RSVP deadline.
         *
         * trim() ensures that an empty value, or a value containing only
         * spaces, does not create a blank visual gap in the invitation.
         */}
        {content.deadlineText.trim() ? (
          <p className="mx-auto mt-3 max-w-sm font-script text-base italic leading-relaxed text-brass-dark/85 sm:text-lg">
            {content.deadlineText}
          </p>
        ) : null}

        <div className="divider-vine my-6" />

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-6 text-start"
        >
          <div className="flex justify-center gap-4">
            <ChoiceButton
              active={
                status === "yes"
              }
              onClick={() =>
                selectStatus(
                  "yes",
                )
              }
            >
              {content.yes}
            </ChoiceButton>

            <ChoiceButton
              active={
                status === "no"
              }
              onClick={() =>
                selectStatus(
                  "no",
                )
              }
            >
              {content.no}
            </ChoiceButton>
          </div>

          {status === "yes" && (
            <div className="space-y-6">
              <div>
                <span className="mb-2 block text-xs uppercase tracking-widest2 text-brass-dark">
                  {
                    content.guestCountLabel
                  }
                </span>

                <p className="rounded-lg border border-brass/40 bg-white px-4 py-3 font-body text-ink-500">
                  {t(
                    "rsvp.attendingCount",
                  ).replace(
                    "{count}",
                    String(
                      selectedGuestIds.length,
                    ),
                  )}
                </p>
              </div>

              <div>
                <span className="mb-2 block text-xs uppercase tracking-widest2 text-brass-dark">
                  {
                    content.attendeesLabel
                  }
                </span>

                <ul className="overflow-hidden rounded-lg border border-brass/40 bg-white">
                  {invitedGuests.map(
                    (
                      invitedGuest,
                    ) => {
                      const isSelected =
                        selectedGuestIds.includes(
                          invitedGuest.id,
                        );

                      return (
                        <li
                          key={
                            invitedGuest.id
                          }
                          className="border-b border-brass/20 last:border-b-0"
                        >
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-3 font-body text-ink-500">
                            <input
                              type="checkbox"
                              checked={
                                isSelected
                              }
                              onChange={() =>
                                toggleGuest(
                                  invitedGuest.id,
                                )
                              }
                              className="h-4 w-4 rounded border-brass/50 accent-brass focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
                            />

                            <span>
                              {
                                invitedGuest.full_name
                              }
                            </span>
                          </label>
                        </li>
                      );
                    },
                  )}
                </ul>
              </div>
            </div>
          )}

          <label className="block">
            <span className="mb-2 block text-xs uppercase tracking-widest2 text-brass-dark">
              {
                content.messageLabel
              }
            </span>

            <textarea
              value={message}
              onChange={(e) =>
                setMessage(
                  e.target.value,
                )
              }
              rows={4}
              className="w-full rounded-lg border border-brass/40 bg-white px-4 py-3 font-body focus-visible:outline-none"
            />
          </label>

          {error && (
            <p className="text-sm text-signet">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={
              status ===
                "pending" ||
              isSubmitting
            }
            className="w-full rounded-full bg-brass px-6 py-4 text-sm uppercase tracking-widest2 text-ink-900 transition disabled:opacity-40"
          >
            {isSubmitting
              ? "…"
              : initialRsvp
                ? content.update
                : content.submit}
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