# Phase 16 — PLAN

## Steps

1. `tests/test_dashboard_ui_enterprise.py` (written first, must fail):
   - each of `/admin`, `/host`, `/profile` renders RTL, `#sidebar`, the dark
     coffee `#4a3b32`, cream `#f5f0e6` and primary `#6f4e37`;
   - each has `.search-input`, a bell with `aria-label="اعلان‌ها"` and
     `id="topbar-name"`;
   - per-dashboard KPI ids and Persian labels;
   - host has `#room-modal` (`role="dialog"`, `aria-modal="true"`) around
     `#room-form`; profile has `#profile-edit-modal` around
     `#profile-edit-form`;
   - no external assets (`http://`, `https://`, `cdn.`, `tailwind`, `@import`).
2. Update `tests/test_admin_dashboard_ui.py` for the new admin KPI row
   (three cards; `stat-pending` retired) and the dark sidebar.
3. Rewrite the shared shell per page:
   - `admin.html`: dark sidebar tokens, sidebar/nav colours, three KPI cards and
     `renderKpis()` without the pending card. Everything else stays.
   - `host_dashboard.html`: new sidebar + header, KPI row, listings table,
     restyled bookings table, `#room-modal` around the existing room form.
     `renderMyListings` emits `<tr>`s; revenue KPI joins bookings to
     `rooms[].id` → `price_per_night`; header search filters listings.
   - `profile.html`: new sidebar + header (bell mount kept), identity + three KPI
     cards, bookings table rendered from `/api/v1/bookings/mine`, edit form moved
     into `#profile-edit-modal`, header search filters bookings.
4. Run the two dashboard tests, then the full suite.
5. Commit on `dev`, merge into `main`, push, return to `dev`.

## Verification

- `python -m pytest tests/test_dashboard_ui_enterprise.py tests/test_admin_dashboard_ui.py -q`
- `python -m pytest` — full suite green before any commit.
- Markup and CSS are asserted by tests; pages are not opened in a browser here.
