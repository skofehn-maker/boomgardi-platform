# Phase 17 — PLAN

## Steps

1. Tests first (must fail):
   - `tests/test_admin_ban_users.py` — admin ban endpoint contract.
   - `tests/test_ui_completion.py` — hero + filters, amenities/reviews, guest pay
     and review controls, host revenue modal, admin revenue KPI and ban button,
     Tahoma/theme/no-external-asset checks.
   - Update the two superseded assertions: the guest payment test (direct pay)
     and the admin KPI tests (revenue instead of listings).
2. Backend: add `PATCH /api/v1/users/{user_id}/ban` to `app/api/v1/users.py`
   with the self/admin guards from ADR 0013.
3. Templates:
   - `index.html`: hero scene + search inside hero, filter bar styling, Tahoma.
   - `listing_detail.html`: amenities + mock reviews sections.
   - `profile.html`: in-place pay button, review modal for finished trips.
   - `host_dashboard.html`: "درآمد کل" label, listing form moved into
     `#listing-modal`.
   - `admin.html`: revenue KPI, ban button + `banUser()` fetch.
   - All templates: Tahoma stack.
4. Run the new tests, then the full suite.
5. Commit on `dev`, merge `dev` into `main` (`--no-ff`, message
   "merge: complete features for all 3 roles"), push `main`, return to `dev`.

## Verification

- `python -m pytest tests/test_admin_ban_users.py tests/test_ui_completion.py -q`
- `python -m pytest` — full suite green before the commit.
- Markup/CSS asserted by tests; pages are not opened in a browser.
