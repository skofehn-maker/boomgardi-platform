# ADR 0014 — In-place mock payment and presentation-only reviews

## Context

The guest dashboard should let a pending booking be paid on the spot and a
completed trip be reviewed. The project has a mock payment page
(`/payment/{id}`) and no reviews table or endpoint.

## Decision

- **Payment**: the pending row in `profiles.html`'s bookings table gets a
  "پرداخت" button that calls the existing `PATCH /api/v1/bookings/{id}/pay` with
  a fresh `Idempotency-Key` and then re-reads `/api/v1/bookings/mine`. The mock
  gateway page stays in place and keeps working; the dashboard simply skips the
  extra navigation. No new payment endpoint or state transition is introduced,
  so ADR 0009's mock-payment rules still hold.
- **Reviews**: there is no review model and adding one would need a migration,
  endpoints and moderation. The phase asks for a *mock*, so reviews are
  presentation-only:
  - `listing_detail.html` shows a static "نظرات" sample block, clearly a sample.
  - The guest dashboard offers "ثبت نظر" for bookings whose stay has ended
    (`status == "confirmed"` and `check_out < today`). The modal stores the text
    in `localStorage` under `boomgardi_reviews` and marks the row reviewed.
    Nothing is sent to the server, and no other user sees it.
- Time-dependent UI uses the Jalali presentation layer for dates and the client
  clock only to decide "finished trip"; the API remains the source of truth for
  status.

## Consequences

- No migration and no schema drift; a real reviews feature can replace the
  localStorage stub later without touching booking/payment code.
- Clearing browser storage loses the mock reviews, which is acceptable for a
  demonstration feature.
