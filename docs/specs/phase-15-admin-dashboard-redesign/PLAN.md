# Phase 15 — PLAN

## Steps

1. `tests/test_admin_dashboard_ui.py` — acceptance test over `GET /admin`:
   - RTL document, cream sidebar `#eaddcd`, page background `#f5f0e6`;
   - logo block with "بومگردی";
   - five menu labels (داشبورد، کاربران، اقامتگاه‌ها، رزروها، تنظیمات);
   - header search (`id="table-search"`) and bell (`aria-label="اعلان‌ها"`);
   - KPI ids `stat-users`, `stat-bookings`, `stat-pending`, `stat-listings`
     plus their Persian labels;
   - recent-bookings table `id="recent-bookings-body"`;
   - single internal `<style>` block, no `http://`/`https://`/CDN/Tailwind/`@import`;
   - earlier contracts still present (`view-dashboard`, `view-listings`,
     `listings-body`, `booking-status-filter`, the three API paths).
2. Run the test — it must fail against the current dark-sidebar template.
3. Rewrite the CSS and markup in `app/templates/admin.html`; keep the script's
   authentication, helpers, table rendering, view switching and API calls.
4. Extend the script only where the new UI needs it:
   - `renderKpis()` replaces `renderStats()` and reads all three collections;
   - `renderRecentBookings()` renders the five newest rows;
   - `loadBookings()` / `loadListings()` also refresh the KPIs and the recent
     table; the dashboard loads all three endpoints at startup.
5. Run the phase test, then the full suite (`python -m pytest`).
6. Commit and push to `dev`.

## Verification

- `python -m pytest tests/test_admin_dashboard_ui.py` — pass.
- `python -m pytest` — all pass (no regressions in the admin/RBAC/listing tests).
- Page markup reviewed; the page is not opened in a browser in this phase.
