"""Phase 15 acceptance test: enterprise admin dashboard, Coffee & Cream theme.

Written before the implementation (Iron Rule 1). The page is a static shell that
hydrates from the existing admin APIs, so the test asserts the shipped markup
and styling contract rather than browser behaviour.
"""

import asyncio

from httpx import ASGITransport, AsyncClient

from app.main import app


async def _admin_html() -> str:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.get("/admin")
        assert response.status_code == 200, response.text
        return response.text


def test_admin_page_is_rtl_and_uses_the_cream_palette():
    body = asyncio.run(_admin_html())

    assert 'dir="rtl"' in body
    assert "#6f4e37" in body, "coffee brown must remain the primary colour"
    assert "#f5f0e6" in body, "page background must stay cream"
    assert "#eaddcd" in body, "the sidebar must use the darker cream tone"


def test_sidebar_sits_on_the_right_with_the_logo_and_five_menu_items():
    body = asyncio.run(_admin_html())

    assert 'id="sidebar"' in body
    assert "بومگردی" in body

    for label in ("داشبورد", "کاربران", "اقامتگاه‌ها", "رزروها", "تنظیمات"):
        assert label in body, label


def test_header_has_a_search_bar_and_the_notification_bell():
    body = asyncio.run(_admin_html())

    assert 'id="table-search"' in body
    assert 'type="search"' in body
    assert 'aria-label="اعلان‌ها"' in body


def test_four_kpi_cards_cover_users_bookings_pending_and_listings():
    body = asyncio.run(_admin_html())

    for element_id in (
        'id="stat-users"',
        'id="stat-bookings"',
        'id="stat-pending"',
        'id="stat-listings"',
    ):
        assert element_id in body, element_id

    for label in ("کل کاربران", "کل رزروها", "رزروهای در انتظار", "کل اقامتگاه‌ها"):
        assert label in body, label


def test_recent_bookings_table_is_rendered_below_the_cards():
    body = asyncio.run(_admin_html())

    assert 'id="recent-bookings-body"' in body
    assert "آخرین رزروها" in body


def test_page_keeps_its_api_contracts_and_has_no_external_assets():
    body = asyncio.run(_admin_html())

    assert "/api/v1/users/" in body
    assert "/api/v1/bookings/all" in body
    assert "/api/v1/listings/admin" in body

    # Contracts relied on by phases 3 and 13.
    assert 'id="view-dashboard"' in body
    assert 'id="view-listings"' in body
    assert 'id="listings-body"' in body
    assert 'id="booking-status-filter"' in body

    assert body.count("<style") == 1, "the page must use one internal stylesheet"
    assert body.count("<link") == 0, "no external stylesheets or fonts"
    lowered = body.lower()
    for banned in ("http://", "https://", "cdn.", "tailwind", "@import"):
        assert banned not in lowered, banned
