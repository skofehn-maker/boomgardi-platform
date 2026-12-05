# ADR 0015 — Role-based access separation

## Status

Accepted (phase 18).

## Context

The platform has three roles (`guest`, `host`, `admin`) and three dashboards.
Endpoints only required “some authenticated user”, so a guest could open the
host inbox, a host could open the admin inbox, and an admin could read the guest
list. The frontend also mixed the shells: the host sidebar offered a link to the
admin panel, and the guest sidebar offered a home link and an admin link.

Page shells cannot be guarded on the server: the access token lives in
`localStorage` and is sent by `fetch`, not with the navigation request. The page
route in `app/main.py` only streams the template.

## Decision

1. Every dashboard API declares its role with one FastAPI dependency from
   `app/api/deps.py`:

   ```python
   get_current_admin = require_roles("admin")
   get_current_host = require_roles("host")
   get_current_guest = require_roles("guest")
   ```

   A role mismatch answers `403` with a Persian message. `401` stays reserved
   for a missing/invalid token.

2. Role matrix:

   | Endpoint | Allowed |
   | --- | --- |
   | `POST /bookings` | guest |
   | `GET /bookings/mine` | guest, host |
   | `GET /bookings/host` | host |
   | `GET /bookings/all` | admin |
   | `PATCH /bookings/{id}/confirm` | host |
   | `PATCH /bookings/{id}/pay` | guest |
   | `PATCH /bookings/{id}/cancel` | guest, host |

   `/bookings/mine` includes hosts because the profile page is the shared
   account page; ownership (`guest_id == current_user.id`) is still the filter,
   so it never leaks another account's rows. Admins use `/bookings/all`.

3. Page shells are guarded in the browser: each dashboard reads the cached role
   from `localStorage` and redirects a signed-in account to its own home. All
   data behind the shell is protected by rule 1, so the redirect is only a
   usability measure, never the security boundary.

4. The sidebar of each shell lists only that role's sections; no shell links to
   another role's dashboard.

## Consequences

- A mis-scoped request fails loudly (`403`) instead of returning an empty list,
  which is what made the original bug hard to see.
- Adding a role means adding one dependency, not touching every endpoint.
- The host's booking price is computed server-side (nights × room price) and
  returned as `total_price`; no new column and no migration are needed.
