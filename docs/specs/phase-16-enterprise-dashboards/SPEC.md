# Phase 16 — Professional Enterprise Dashboards (Admin / Host / Guest)

## Goal

Bring all three dashboards onto one enterprise shell — right-hand sidebar in dark
coffee (`#4a3b32`) with cream text (`#f5f0e6`), a cream content canvas
(`#f5f0e6`), a sticky header (search, notification bell, signed-in user), KPI
cards, light tables and coffee-brown primary actions — without changing any API
contract or the existing data-fetching JavaScript.

Templates: `admin.html`, `host_dashboard.html` (served at `/host`), `profile.html`.
There is no `host.html`; `/host` is `host_dashboard.html` and `/profile` is the
guest dashboard.

## Shared shell

| Region | Rule |
| --- | --- |
| Sidebar | Fixed right, `#4a3b32`, cream `#f5f0e6` text, coffee `#6f4e37` active/hover accent, logo block "بومگردی" |
| Content | `#f5f0e6` background; `.main` offset by the sidebar width on ≥1024px, drawer below |
| Header | Sticky, search input (`.search-input`), bell (`aria-label="اعلان‌ها"`), user chip (`id="topbar-name"`) |
| Cards | White, 1px `#efe4d6` border, radius 16–18px, `0 10px 30px rgba(74,59,50,.07)` shadow |
| Tables | No heavy borders: header `#faf5ea`, row divider `#f3ebdf`, hover `#fdfaf3`, rounded card |
| Buttons | Primary `#6f4e37` on cream text; secondary outlined cream |
| Modals | `role="dialog"`, `aria-modal="true"`, coffee-tinted backdrop, Esc/backdrop close, focus on first field |

## Per dashboard

### Admin (`/admin`)
- KPIs: **کل کاربران**, **کل رزروها**, **کل اقامتگاهها** (`stat-users`,
  `stat-bookings`, `stat-listings`). The pending count moves into the bookings
  table (status filter/labels) so the row matches the instructor's spec.
- Tables: recent bookings, users, listings, bookings (unchanged data source).
- No modal: the admin page has no create/edit form.

### Host (`/host`)
- KPIs: **اقامتگاههای من**, **رزروهای من**, **درآمد**
  (`stat-listings`, `stat-bookings`, `stat-revenue`).
  Revenue = Σ over *confirmed* bookings of nights × the room's
  `price_per_night`, joined through the `room_id` both endpoints already return;
  pending revenue is excluded and the card note says so.
- Tables: my listings (with status badge, rooms summary, publish / add-room
  actions) and incoming bookings (same headers and confirm/cancel actions).
- Modals: **افزودن اتاق** (`#room-modal`), which wraps the existing
  `#room-form` unchanged (same input ids, same POST `/rooms`, same
  `Idempotency-Key`).

### Guest (`/profile`)
- KPIs: **رزروهای من**, **در انتظار**, **تأییدشده**
  (`stat-bookings`, `stat-pending`, `stat-confirmed`).
- Tables: my bookings with Jalali dates, status badge, پرداخت (pending only,
  links to `/payment/{id}`) and لغو رزرو.
- Modal: **ویرایش پروفایل** (`#profile-edit-modal`) wrapping the existing
  `#profile-edit-form` and its `PUT /api/v1/users/me` call.
- The notification bell stays mounted on `#notification-bell` so
  `notifications.js` keeps working.

## Constraints

- One internal `<style>` block per page; no Tailwind, CDN, `@import` or web fonts.
  `profile.html` keeps its local `/static/css/notifications.css` link for the bell.
- Every id/selector the existing tests and scripts rely on is preserved:
  `view-dashboard`, `view-listings`, `listings-body`, `booking-status-filter`,
  `host-recent-bookings`, `my-listings-body`, `listing-form`, `room-form`,
  `profile-bookings`, `profile-bookings-body`, `profile-edit-form`,
  `edit-fullname`, `ROLE_LABELS`, the booking action endpoints.
- No new endpoint, no schema change, no migration.

## Out of scope

- Admin user/listing mutations (there is no such API).
- Real revenue accounting: the host figure is a presentation-only estimate from
  confirmed bookings and current room prices.
