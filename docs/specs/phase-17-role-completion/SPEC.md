# Phase 17 — Complete the product for Guest, Host and Admin

## Goal

Close the remaining product gaps so each of the three roles has a complete,
coherent Coffee & Cream experience, without renaming the app ("بومگردی") and
without adding an asset pipeline.

## Global UI

- One font stack on every template: `Tahoma, "Segoe UI", Arial, sans-serif`
  (readable Persian system font, no web-font download).
- Home page hero: a welcome banner with a layered nature scene (inline SVG
  hills/sun, CSS gradients — no image files), the headline, and the search bar
  **inside** the hero.
- The public navbar shows "پروفایل من" and "خروج" (and hides "ورود / ثبت‌نام")
  whenever a valid session token is present.

## Guest

- Home page filters: city (text) and maximum price (select), both in the hero;
  they map to the existing `GET /api/v1/listings?city=&max_price=` query.
- Listing detail: static "امکانات" chips and a mock "نظرات" block (star ratings
  and sample comments, labelled as a sample).
- Guest dashboard: pending bookings get a "پرداخت" button that pays through the
  existing `PATCH /bookings/{id}/pay` (status becomes `confirmed`) and refreshes
  the row/KPIs; finished trips (`confirmed` + past check-out) get "ثبت نظر",
  which opens a modal and stores the text locally (ADR 0014).

## Host

- KPI row labelled "درآمد کل" (confirmed bookings × current room price).
- "اقامتگاه جدید" opens the add-listing form in a modal
  (`#listing-modal`) with title, city, address and description; the existing
  `POST /api/v1/listings` call and `Idempotency-Key` are unchanged.
- The incoming-bookings table keeps "تأیید" and "لغو" actions.

## Admin

- KPI cards: کل کاربران، کل رزروها، درآمد کل.
  Revenue = Σ confirmed bookings × the room's `price_per_night`, joined through
  the `room_id` returned by `/api/v1/bookings/all` and the rooms returned by
  `/api/v1/listings/admin`.
- Users table: an active, non-admin user has a "مسدود کردن" button that calls
  the new `PATCH /api/v1/users/{id}/ban` (ADR 0013), then refreshes the table.

## Constraints

- Internal CSS only; no CDN, Tailwind, `@import` or remote images/fonts.
- All existing tests keep passing; the two deliberate contract changes are
  documented here: the admin KPI set (listings count moves to the listings
  panel caption) and the guest pay control (direct mock payment instead of a
  link to the gateway, which still exists).

## Out of scope

- Real review storage/moderation, unban UI, image uploads, payment provider.
