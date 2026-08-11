# Wedding Invitation Platform — Skeleton

A cinematic, single-page, mobile-first wedding invitation. Next.js 16 (App
Router) + TypeScript + Tailwind + Motion, backed by Supabase (Postgres +
Storage), transactional email via Resend, deployed on Vercel.

## Stack

- **Next.js 16** — App Router, Server Components for data fetching, one
  client component (`InvitationClient`) orchestrating the scroll sections.
- **TypeScript** — strict mode.
- **Tailwind CSS** — design tokens in `tailwind.config.ts` (see the comment
  at the top of that file for the palette rationale).
- **Motion (Framer Motion)** — `motion/react`, used for the "Tap to Open"
  seal-crack moment and scroll-triggered section reveals.
- **Supabase** — Postgres schema in `supabase/schema.sql`, Storage buckets
  for the couple photo + gallery.
- **Resend** — best-effort email notification to the couple when a guest
  RSVPs (`src/lib/resend.ts`); guest-facing confirmation is shown in-page.
- **Vercel** + **GitHub** — deploy target / source control (no code here is
  Vercel-specific beyond standard Next.js conventions).

## How the pieces fit together

```
/<locale>/<slug>          → one personalized invitation, e.g. /en/az7f2q
middleware.ts             → redirects bare "/" and "/<slug>" to "/<locale>/..."
                             based on Accept-Language, so links stay short
                             for WhatsApp
app/[locale]/[slug]/page.tsx
                           → Server Component: resolves the slug to a guest
                             server-side via the SERVICE ROLE client, fetches
                             couple/events/gallery/rsvp, then hands it all to
InvitationClient.tsx       → Client Component: renders Hero first; every
                             other section only mounts after "Tap to Open" is
                             tapped. No "Next" buttons — scroll only, plus
                             tap-triggered actions (RSVP, Maps, gallery
                             lightbox, Whish, music).
```

### Bride/groom split logic

`guests.invited_by` (`'bride' | 'groom'`) is set per guest in Supabase. It
currently drives one thing end-to-end: `GiftSection.tsx` picks
`couple.bride_whish_phone` or `couple.groom_whish_phone` based on it. The
column is generic enough to extend to other per-side differences later
(e.g. a different invitation message tone, or separate entourage lists)
without a schema change — just branch on `guest.invited_by` wherever needed,
the same way `GiftSection` does.

### RSVP flow

- `RSVPSection.tsx` shows the form if the guest hasn't responded yet, or a
  confirmation screen with an "Edit your response" link if they have.
- Selecting **No** zeroes `attending_count` and hides the guest-count/name
  fields; selecting **Yes** clamps the count to `guests.max_guests`.
- `POST /api/rsvp` re-validates `attending_count <= max_guests` server-side
  (never trusts the client) and upserts on `guest_id`, so resubmitting edits
  the same row. A Postgres trigger (`enforce_attending_count_within_max` in
  `schema.sql`) enforces the same rule as defense-in-depth.

### Invitation slug generation

- Guest invitation URLs are based on `guests.invite_slug` and are generated
  as URL-safe slugs from names, for example:
  - `Nemer Ellieh` -> `nemer-ellieh`
  - `El Ellieh Family` -> `el-ellieh-family`
  - `Joseph & Maria Khoury` -> `joseph-and-maria-khoury`
- Normalization rules:
  - lowercase
  - spaces/symbol separators -> `-`
  - `&` -> `and`
  - remove unsafe URL characters
  - collapse duplicate hyphens
  - trim leading/trailing hyphens
- Slugs are unique per wedding via a DB unique index on
  `(wedding_id, invite_slug)`. Collision handling appends numeric suffixes:
  `george-haddad`, `george-haddad-2`, `george-haddad-3`, ...
- Admin guest APIs allow manual slug edits and still keep uniqueness.

### Admin guest API (protected)

- `POST /api/admin/guests` creates a guest and auto-generates a unique
  `invite_slug` from `display_name` unless `invite_slug` is provided.
- `PATCH /api/admin/guests/:id` updates guest fields and supports manual
  `invite_slug` edits.
- Both endpoints require `ADMIN_API_KEY` in either:
  - `x-admin-api-key: <key>`
  - `Authorization: Bearer <key>`

### Whish / gift payments

`buildWhishLink()` in `GiftSection.tsx` is a placeholder deep link — it does
**not** collect or store any payment credentials. Swap its body for a real
Whish Pay checkout-session call when that integration is available; nothing
else in the section needs to change.

### Localization (English / Arabic)

- `src/lib/i18n/config.ts` — locale list + LTR/RTL map.
- `messages/en.json`, `messages/ar.json` — flat-ish nested dictionaries.
- `app/[locale]/layout.tsx` sets `<html lang dir>` per locale, so Arabic
  gets a real `dir="rtl"` document, not just mirrored CSS.
- `useTranslations()` / `useLocale()` (`src/lib/i18n/I18nProvider.tsx`) — a
  small context-based hook, deliberately dependency-free. Swap for
  `next-intl` later if you need pluralization/ICU — the call sites
  (`t("rsvp.submit")`) won't need to change.

## Setup

1. **Supabase**
   - Create a project, then run `supabase/schema.sql` in the SQL editor.
   - Create two Storage buckets: `media` (couple photo) and `gallery`
     (gallery images), both public-read.
   - Insert one row into `couple_settings`, your `wedding_events` rows
     (ceremony + reception), and one `guests` row per invite (set
     `invited_by` per guest).

2. **Environment variables** — copy `.env.example` to `.env.local` and fill
   in the Supabase URL/keys, Resend key (optional), and notification email.
  Set `ADMIN_API_KEY` before calling admin guest endpoints.

3. **Install & run**
   ```bash
   npm install
   npm run dev
   ```

4. **Deploy** — push to GitHub, import into Vercel, add the same env vars
   there.

## Notes / things left intentionally open for you to fill in

- `public/audio/wedding-theme.mp3` — add your track (see
  `public/audio/README.txt`).
- `public/textures/grain.png` — optional subtle grain texture referenced by
  the `bg-grain` Tailwind utility; omit or replace freely.
- Guest CSV import / an admin screen for managing `guests` and RSVPs isn't
  included here — this skeleton assumes you seed `guests` directly in
  Supabase or build that admin tool separately.

## Security note

Invitation slugs are identifiers for routing and personalization only. They
must not be used as secure authentication tokens, and admin-only data/actions
must stay behind server-side auth checks (for example, `ADMIN_API_KEY` on
admin API routes).
