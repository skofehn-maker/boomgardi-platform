# ADR 0013 — Admins ban accounts by deactivating `is_active`

## Context

The admin dashboard needs a "مسدود کردن" (ban) action. `User.is_active` already
exists, and both `POST /api/v1/auth/login` and `get_current_user` reject inactive
accounts, so the flag is the only thing standing between the panel and a working
ban.

## Decision

- New admin-only endpoint: `PATCH /api/v1/users/{user_id}/ban`.
- It sets `is_active = False`; no row is deleted, so bookings, listings and the
  audit trail keep their foreign keys.
- Requires `Idempotency-Key` like every mutating endpoint (Iron Rule 4). The
  write is absolute (`is_active = False`), so a replay converges on the same
  state and no key table is needed — the same reasoning as ADR 0010.
- An admin cannot ban their own account, and admins cannot ban other admins;
  both answer `409`. This keeps at least one working administrator and closes
  the obvious privilege-escalation path.
- Existing sessions stop working immediately because `get_current_user` loads
  the row on every request; login returns `403` for a banned account.
- No unban endpoint yet: reactivation is a support operation, not a dashboard
  action, and is out of scope for this phase.

## Consequences

- Bans are reversible at the data level (flip the flag) without losing data.
- The UI must refresh the users table after a ban so the badge turns "غیرفعال".
