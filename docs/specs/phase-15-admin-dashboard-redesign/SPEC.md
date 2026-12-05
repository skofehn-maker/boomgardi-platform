# Phase 15 — Enterprise Admin Dashboard (Coffee & Cream)

## Goal

Redesign `app/templates/admin.html` so an instructor sees a modern enterprise-style
admin dashboard: right-hand RTL sidebar, header with search and notification bell,
four cross-entity KPI cards and a clean data table — while keeping the project's
existing "Coffee & Cream" palette instead of a dark navigation rail.

## Constraints

- Single template file, internal CSS only. No Tailwind, no CDNs, no `<link>` to a
  stylesheet, no `@import`, no web fonts fetched over the network.
- Palette: `#6f4e37` (coffee brown, primary text/buttons), `#f5f0e6` (page
  background), `#eaddcd` (sidebar), white cards, soft shadows.
- All existing API calls stay: `/api/v1/users/`, `/api/v1/bookings/all`,
  `/api/v1/listings/admin`, plus the existing bookings status filter contract
  (`id="booking-status-filter"`) and the `view-dashboard` / `view-listings`
  sections required by earlier phases.
- Persian RTL copy; `Asia/Tehran` only in the presentation layer (unchanged).
- No backend change: the dashboard derives every KPI from the three existing
  endpoints.

## Layout

| Region | Requirement |
| --- | --- |
| Sidebar | Fixed on the **right**, background `#eaddcd`, with the "بومگردی" logo block at the top |
| Sidebar menu | Icons + labels: داشبورد، کاربران، اقامتگاه‌ها، رزروها، تنظیمات |
| Main area | Background `#f5f0e6` |
| Header | Sticky, holds the global search bar and the notification bell |
| Body | 4 KPI cards, then a "آخرین رزروها" table, then the existing users table |

## KPI cards

Four white cards with coffee-brown text and a soft shadow, each with an icon,
a label and a live value (Persian digits):

1. کل کاربران — `users.length`
2. کل رزروها — `bookings.length`
3. رزروهای در انتظار — bookings with `status === "pending"`
4. کل اقامتگاه‌ها — `listings.length`

Values render `—` until the corresponding endpoint has answered, so a failed
request never looks like a genuine zero.

## Data table

"آخرین رزروها" sits directly below the KPI row and lists the first five rows of
`/api/v1/bookings/all` (guest, listing/room, check-in in Jalali, status badge)
with a link that scrolls to the full bookings view. The full users table and the
existing listings/bookings views remain.

## Out of scope

- No new endpoints, no backend aggregation.
- No changes to `notifications.js` or the booking/listing tables.
- Settings stays a disabled "به‌زودی" item: there is no settings API.
