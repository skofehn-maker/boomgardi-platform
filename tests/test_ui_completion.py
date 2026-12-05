"""Phase 17 acceptance tests: the finished Coffee & Cream UI for all roles.

Written before the implementation (Iron Rule 1). Static/template assertions —
the behaviour behind them is covered by the API and page tests.
"""

import asyncio

from httpx import ASGITransport, AsyncClient

from app.main import app

PAGES = (
    "/",
    "/login",
    "/register",
    "/admin",
    "/host",
    "/host/bookings",
    "/profile",
    "/profile/bookings",
)


async def _html(path: str) -> str:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.get(path)
        assert response.status_code == 200, (path, response.text)
        return response.text


def test_every_page_uses_tahoma_and_the_coffee_palette():
    for path in PAGES:
        body = asyncio.run(_html(path))
        assert "Tahoma" in body, path
        assert "#6f4e37" in body, path
        assert "#f5f0e6" in body, path


def test_home_page_hero_contains_the_search_bar_and_filters():
    body = asyncio.run(_html("/"))

    assert 'class="hero"' in body
    assert 'id="city-search"' in body
    assert 'id="max-price"' in body
    assert 'id="search-btn"' in body

    # Both filter controls live inside the hero banner.
    hero = body.split('class="hero"', 1)[1].split("</section>", 1)[0]
    assert 'id="city-search"' in hero
    assert 'id="max-price"' in hero
    assert 'id="search-btn"' in hero

    # A nature scene drawn in markup, not a remote image.
    assert "<svg" in hero
    assert "http://" not in body and "https://" not in body


def test_home_navbar_exposes_profile_and_logout():
    body = asyncio.run(_html("/"))
    assert 'id="nav-profile"' in body
    assert 'id="nav-logout"' in body
    assert "پروفایل من" in body
    assert "خروج" in body


def test_listing_detail_has_amenities_and_mock_reviews():
    body = asyncio.run(_html("/listings/259ea61c-357e-4436-95e9-973cd75c17b2"))

    assert 'id="amenities"' in body
    assert "امکانات" in body
    assert 'id="reviews"' in body
    assert "نظرات" in body
    assert "نظر نمونه" in body


def test_guest_dashboard_pays_in_place_and_reviews_finished_trips():
    body = asyncio.run(_html("/profile"))

    assert 'data-action="pay"' in body
    assert "/pay" in body
    assert "ثبت نظر" in body
    assert 'id="review-modal"' in body
    assert "boomgardi_reviews" in body


def test_host_dashboard_has_total_revenue_and_a_listing_modal():
    body = asyncio.run(_html("/host"))

    assert "درآمد کل" in body
    assert 'id="stat-revenue"' in body
    assert 'id="listing-modal"' in body
    assert 'role="dialog"' in body
    assert 'id="listing-form"' in body
    assert "تأیید" in body
    assert "لغو" in body


def test_admin_kpis_show_users_bookings_and_revenue():
    body = asyncio.run(_html("/admin"))

    for element_id in (
        'id="stat-users"',
        'id="stat-bookings"',
        'id="stat-revenue"',
    ):
        assert element_id in body, element_id

    for label in ("کل کاربران", "کل رزروها", "درآمد کل"):
        assert label in body, label
