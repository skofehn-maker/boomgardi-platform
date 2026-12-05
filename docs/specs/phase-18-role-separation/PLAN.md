# Phase 18 — Plan

1. `tests/test_role_separation.py` first (Iron Rule 1): role matrix for the
   booking endpoints, host inbox scoping, server-side price, shell sidebars and
   the `console.log(data)` debug hooks. Run it, watch it fail.
2. `app/api/deps.py`: `require_roles(*roles)` factory plus the
   `get_current_host` / `get_current_guest` aliases.
3. `app/schemas/booking.py`: `total_price` on `BookingResponse` and
   `GuestBookingResponse`.
4. `app/api/v1/bookings.py`:
   - guest-only create, host-only inbox and confirm, guest-only pay, guest+host
     cancel, admin-only `/all`;
   - inbox query keeps `Booking -> Room -> Listing` with
     `Listing.host_id == current_user.id`;
   - `_price_for` computes nights × `Room.price_per_night` and the total travels
     with the create response and with `/mine` rows.
5. Shells: sidebar items and role redirects in `host_dashboard.html`,
   `profile.html`, `admin.html`; admin links removed from the two host pages;
   `console.log(data)` in the host and guest booking fetches.
6. `tests/test_admin_bookings.py`: the admin account no longer reads
   `/bookings/mine` (now 403) — the superseded assertion is updated.
7. `docs/adr/0015-role-based-access-separation.md`.
8. `python -m pytest -q`, then the requested git sequence on `main`.
