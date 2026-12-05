# Phase 18 — Role Separation, Host Inbox and Booking Price

## Problem

The three dashboards drifted apart from their roles:

- The host shell exposed an admin panel entry and admin-flavoured copy.
- `/api/v1/bookings/host` was reachable by any authenticated account, so the
  "incoming bookings" table could be filled by a caller that does not host the
  listing (and an admin could open a host inbox).
- `/api/v1/bookings/mine` was reachable by an admin account.
- The guest shell listed «صفحه اصلی» and «پنل مدیریت» next to the two sections a
  guest actually needs.
- The booking price was only computed in the browser; the API response carried
  no server-side total.

## Scope

### 1. Strict role checks (API)

One dependency per role decides who may call a dashboard endpoint
(`app/api/deps.py`):

| Endpoint | Guest | Host | Admin |
| --- | --- | --- | --- |
| `POST /api/v1/bookings` | 201 | 403 | 403 |
| `GET /api/v1/bookings/mine` | 200 (own) | 200 (own) | 403 |
| `GET /api/v1/bookings/host` | 403 | 200 (own listings) | 403 |
| `GET /api/v1/bookings/all` | 403 | 403 | 200 |
| `PATCH /api/v1/bookings/{id}/confirm` | 403 | 200 (own listing) | 403 |
| `PATCH /api/v1/bookings/{id}/pay` | 200 (own) | 403 | 403 |
| `PATCH /api/v1/bookings/{id}/cancel` | 200 (own) | 200 (own listing) | 403 |

`/bookings/mine` stays open to hosts because the account page is shared: a host
is also a person who may have booked a stay. It never exposes another user's
rows, and the admin shell reads `/bookings/all` instead. Everything else is
single-role.

### 2. Host inbox query

`GET /api/v1/bookings/host` joins `Booking -> Room -> Listing`, joins the guest
`User` for display, and filters `Listing.host_id == current_user.id`. A host
therefore sees only bookings of their own listings; a second host sees only
theirs.

### 3. Guest booking creation

`POST /api/v1/bookings` keeps `guest_id` from the access token, stores the
requested `room_id` after checking that the room's listing is published, and
computes the price on the server:

```
total_price = (check_out - check_in).days * room.price_per_night
```

The total is returned in `BookingResponse.total_price` and in every row of
`GET /api/v1/bookings/mine`, so a client never has to trust its own arithmetic.

### 4. Shells

- Host shell (`app/templates/host_dashboard.html`): sidebar is exactly
  «داشبورد», «اقامتگاه‌های من», «رزروهای من», «تنظیمات». No admin entry, no
  admin reveal script. The user card links to the profile page.
  (`app/templates/host.html` does not exist; `host_dashboard.html` is served at
  `/host` by `app/main.py`.)
- Admin shell (`app/templates/admin.html`): sidebar keeps «کاربران»,
  «اقامتگاه‌ها», «رزروها».
- Guest shell (`app/templates/profile.html`): sidebar is exactly «رزروهای من»
  and «ویرایش پروفایل» (the latter opens the edit modal).
- Every shell redirects a signed-in account whose role is not the shell's role
  to its own home (`admin -> /admin`, `host -> /host`, `guest -> /profile`).

### 5. Debug aid

The booking fetches of the host shell and the guest shell log the received
payload with `console.log(data)`.

## Out of scope

- No new database column, no migration: the price is derived from the stored
  room price, so it cannot drift.
- No change to the double-booking guarantee (`EXCLUDE USING gist`, ADR 0005).

## Acceptance

`tests/test_role_separation.py` (written first) plus the existing suite:
`python -m pytest -q` must be green.
