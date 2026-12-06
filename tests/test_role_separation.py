"""Phase 18 acceptance tests: role separation, host inbox, booking price.

Written before the implementation (Iron Rule 1). Runs against an in-memory
SQLite database with ``get_db`` overridden, so ``dev.db`` is never touched.
"""

import asyncio
import uuid
from contextlib import asynccontextmanager
from datetime import date, timedelta

from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.listing import Listing, Room
from app.models.user import User

ADMIN = {"email": "admin@boom.local", "password": "Admin@1234"}
HOST = {"email": "host@boom.local", "password": "Host@1234"}
OTHER_HOST = {"email": "other@boom.local", "password": "Other@1234"}
GUEST = {"email": "guest@boom.local", "password": "Guest@1234"}
OTHER_GUEST = {"email": "guest2@boom.local", "password": "Guest@1234"}

DAY = date.today() + timedelta(days=14)
PRICE = 1450000.0
OTHER_PRICE = 900000.0


@asynccontextmanager
async def api_client():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    ids: dict[str, uuid.UUID] = {}
    async with session_factory() as session:
        accounts = {
            "admin": (ADMIN, "admin", "مدیر سامانه"),
            "host": (HOST, "host", "میزبان بوم"),
            "other_host": (OTHER_HOST, "host", "میزبان دیگر"),
            "guest": (GUEST, "guest", "کاربر مهمان"),
            "other_guest": (OTHER_GUEST, "guest", "مهمان دوم"),
        }
        users = {}
        for name, (account, role, full_name) in accounts.items():
            users[name] = User(
                email=account["email"],
                password_hash=hash_password(account["password"]),
                full_name=full_name,
                role=role,
            )
        session.add_all(users.values())
        await session.flush()

        first = Listing(
            host_id=users["host"].id,
            title="اقامتگاه کویر خور",
            city="خور",
            address="کویر خور",
            status="published",
        )
        second = Listing(
            host_id=users["other_host"].id,
            title="اقامتگاه جنگل ابر",
            city="شاهرود",
            address="جنگل ابر",
            status="published",
        )
        session.add_all([first, second])
        await session.flush()

        first_room = Room(
            listing_id=first.id, name="اتاق نخل", capacity=2, price_per_night=PRICE
        )
        second_room = Room(
            listing_id=second.id,
            name="اتاق بلوط",
            capacity=3,
            price_per_night=OTHER_PRICE,
        )
        session.add_all([first_room, second_room])
        await session.commit()

        ids["host_room"] = first_room.id
        ids["other_room"] = second_room.id
        ids["host_id"] = users["host"].id
        ids["guest_id"] = users["guest"].id

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            yield client, ids
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()


async def _token(client: AsyncClient, account: dict) -> str:
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": account["email"], "password": account["password"]},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _auth(token: str, key: str | None = None) -> dict[str, str]:
    headers = {"Authorization": "Bearer " + token}
    if key:
        headers["Idempotency-Key"] = key
    return headers


async def _book(client: AsyncClient, token: str, room_id, days: int = 2) -> dict:
    response = await client.post(
        "/api/v1/bookings",
        json={
            "room_id": str(room_id),
            "check_in": DAY.isoformat(),
            "check_out": (DAY + timedelta(days=days)).isoformat(),
        },
        headers=_auth(token, str(uuid.uuid4())),
    )
    assert response.status_code == 201, response.text
    return response.json()


# --------------------------------------------------------------- role matrix


def test_guest_is_refused_by_the_host_and_admin_inboxes():
    async def scenario():
        async with api_client() as (client, _ids):
            token = await _token(client, GUEST)

            host_inbox = await client.get("/api/v1/bookings/host", headers=_auth(token))
            assert host_inbox.status_code == 403, host_inbox.text

            admin_inbox = await client.get("/api/v1/bookings/all", headers=_auth(token))
            assert admin_inbox.status_code == 403, admin_inbox.text

    asyncio.run(scenario())


def test_host_is_refused_by_the_admin_inbox_but_reads_own_trips():
    async def scenario():
        async with api_client() as (client, _ids):
            token = await _token(client, HOST)

            admin_inbox = await client.get("/api/v1/bookings/all", headers=_auth(token))
            assert admin_inbox.status_code == 403, admin_inbox.text

            mine = await client.get("/api/v1/bookings/mine", headers=_auth(token))
            assert mine.status_code == 200, mine.text
            assert mine.json() == []

    asyncio.run(scenario())


def test_admin_is_refused_by_the_host_inbox_and_the_guest_trip_list():
    async def scenario():
        async with api_client() as (client, _ids):
            token = await _token(client, ADMIN)

            host_inbox = await client.get("/api/v1/bookings/host", headers=_auth(token))
            assert host_inbox.status_code == 403, host_inbox.text

            mine = await client.get("/api/v1/bookings/mine", headers=_auth(token))
            assert mine.status_code == 403, mine.text

            everything = await client.get("/api/v1/bookings/all", headers=_auth(token))
            assert everything.status_code == 200, everything.text

    asyncio.run(scenario())


def test_only_a_guest_can_create_a_booking():
    async def scenario():
        async with api_client() as (client, ids):
            host_token = await _token(client, HOST)
            response = await client.post(
                "/api/v1/bookings",
                json={
                    "room_id": str(ids["host_room"]),
                    "check_in": DAY.isoformat(),
                    "check_out": (DAY + timedelta(days=2)).isoformat(),
                },
                headers=_auth(host_token, str(uuid.uuid4())),
            )
            assert response.status_code == 403, response.text

    asyncio.run(scenario())


# ------------------------------------------------------------- host scoping


def test_host_inbox_only_lists_bookings_of_its_own_listings():
    async def scenario():
        async with api_client() as (client, ids):
            guest_token = await _token(client, GUEST)
            other_guest_token = await _token(client, OTHER_GUEST)
            host_token = await _token(client, HOST)
            other_host_token = await _token(client, OTHER_HOST)

            own = await _book(client, guest_token, ids["host_room"])
            foreign = await _book(client, other_guest_token, ids["other_room"])

            inbox = await client.get("/api/v1/bookings/host", headers=_auth(host_token))
            assert inbox.status_code == 200, inbox.text
            rows = inbox.json()
            assert [row["id"] for row in rows] == [own["id"]]
            assert rows[0]["guest_email"] == GUEST["email"]

            other_inbox = await client.get(
                "/api/v1/bookings/host", headers=_auth(other_host_token)
            )
            assert [row["id"] for row in other_inbox.json()] == [foreign["id"]]

    asyncio.run(scenario())


# ---------------------------------------------------------------- pricing


def test_booking_stores_its_guest_room_and_server_side_price():
    async def scenario():
        async with api_client() as (client, ids):
            token = await _token(client, GUEST)
            created = await _book(client, token, ids["host_room"], days=3)

            assert created["guest_id"] == str(ids["guest_id"])
            assert created["room_id"] == str(ids["host_room"])
            assert created["total_price"] == PRICE * 3

            mine = await client.get("/api/v1/bookings/mine", headers=_auth(token))
            assert mine.status_code == 200, mine.text
            row = mine.json()[0]
            assert row["id"] == created["id"]
            assert row["total_price"] == PRICE * 3
            assert row["price_per_night"] == PRICE

    asyncio.run(scenario())


# ------------------------------------------------------------------ shells


async def _html(path: str) -> str:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.get(path)
        assert response.status_code == 200, (path, response.text)
        return response.text


def test_host_shell_lists_only_host_sections():
    body = asyncio.run(_html("/host"))

    for label in ("داشبورد", "اقامتگاه‌های من", "رزروها", "صفحه اصلی", "خروج"):
        assert label in body, label

    # No admin surface leaks into the host shell.
    assert "پنل مدیریت" not in body
    assert "کاربران" not in body
    assert 'href="/admin"' not in body
    assert "id=\"admin-link\"" not in body

    # The inbound bookings table is still wired to the host inbox endpoint.
    assert "/api/v1/bookings/host" in body


def test_guest_shell_lists_only_guest_sections():
    body = asyncio.run(_html("/profile"))

    for label in ("رزروهای من", "ویرایش پروفایل"):
        assert label in body, label

    assert "پنل مدیریت" not in body
    assert "کاربران" not in body
    assert 'href="/admin"' not in body
    assert "id=\"quick-admin\"" not in body


def test_admin_shell_lists_users_listings_and_bookings():
    body = asyncio.run(_html("/admin"))

    for label in ("کاربران", "اقامتگاه‌ها", "رزروها"):
        assert label in body, label


def test_booking_fetches_log_what_they_receive():
    host_body = asyncio.run(_html("/host"))
    guest_body = asyncio.run(_html("/profile"))

    assert "console.log(data)" in host_body
    assert "console.log(data)" in guest_body
