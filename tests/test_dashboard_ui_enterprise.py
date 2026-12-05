"""Phase 16 acceptance test: one enterprise shell for all three dashboards.

Written before the implementation (Iron Rule 1). Asserts the shipped markup and
styling contract for /admin, /host and /profile; behaviour is covered by the
existing API-driven page tests.
"""

import asyncio

from httpx import ASGITransport, AsyncClient

from app.main import app

PAGES = ("/admin", "/host", "/profile")


async def _html(path: str) -> str:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.get(path)
        assert response.status_code == 200, (path, response.text)
        return response.text


def test_every_dashboard_uses_the_dark_coffee_shell():
    for path in PAGES:
        body = asyncio.run(_html(path))
        assert 'dir="rtl"' in body, path
        assert 'id="sidebar"' in body, path
        assert "#4a3b32" in body, path
        assert "#f5f0e6" in body, path
        assert "#6f4e37" in body, path
        assert "بومگردی" in body, path


def test_every_dashboard_has_the_header_search_bell_and_user():
    for path in PAGES:
        body = asyncio.run(_html(path))
        assert 'class="search-input"' in body, path
        assert 'aria-label="اعلان‌ها"' in body, path
        assert 'id="topbar-name"' in body, path


def test_admin_kpis_cover_users_bookings_and_listings():
    body = asyncio.run(_html("/admin"))

    for element_id in ('id="stat-users"', 'id="stat-bookings"', 'id="stat-listings"'):
        assert element_id in body, element_id

    for label in ("کل کاربران", "کل رزروها", "کل اقامتگاه‌ها"):
        assert label in body, label


def test_host_kpis_cover_listings_bookings_and_revenue():
    body = asyncio.run(_html("/host"))

    for element_id in (
        'id="stat-listings"',
        'id="stat-bookings"',
        'id="stat-revenue"',
    ):
        assert element_id in body, element_id

    for label in ("اقامتگاه‌های من", "رزروهای من", "درآمد"):
        assert label in body, label

    # Revenue is derived from the two existing endpoints, not a new one.
    assert "/api/v1/listings/mine" in body
    assert "/api/v1/bookings/host" in body


def test_guest_kpis_cover_bookings_pending_and_confirmed():
    body = asyncio.run(_html("/profile"))

    for element_id in (
        'id="stat-bookings"',
        'id="stat-pending"',
        'id="stat-confirmed"',
    ):
        assert element_id in body, element_id

    for label in ("رزروهای من", "در انتظار", "تأییدشده"):
        assert label in body, label

    assert "/api/v1/bookings/mine" in body


def test_host_room_form_lives_in_an_accessible_modal():
    body = asyncio.run(_html("/host"))

    assert 'id="room-modal"' in body
    assert 'aria-modal="true"' in body
    assert 'role="dialog"' in body
    assert 'id="room-form"' in body
    assert "/rooms" in body


def test_guest_profile_form_lives_in_an_accessible_modal():
    body = asyncio.run(_html("/profile"))

    assert 'id="profile-edit-modal"' in body
    assert 'aria-modal="true"' in body
    assert 'role="dialog"' in body
    assert 'id="profile-edit-form"' in body
    assert "/api/v1/users/me" in body


def test_dashboards_load_no_external_assets():
    for path in PAGES:
        body = asyncio.run(_html(path))
        lowered = body.lower()
        for banned in ("http://", "https://", "cdn.", "tailwind", "@import"):
            assert banned not in lowered, (path, banned)
