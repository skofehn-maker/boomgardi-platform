"""Phase 17 acceptance tests: admins ban accounts (ADR 0013).

Written before the implementation (Iron Rule 1). Runs on in-memory SQLite with
``get_db`` overridden, so ``dev.db`` is never touched.
"""

import asyncio
import uuid
from contextlib import asynccontextmanager

from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.user import User

ADMIN = {"email": "admin@boom.local", "password": "Admin@1234"}
GUEST = {"email": "guest@boom.local", "password": "Guest@1234"}
OTHER_ADMIN = {"email": "root@boom.local", "password": "Root@12345"}


@asynccontextmanager
async def seeded_client():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    session_factory = async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with session_factory() as session:
        admin = User(
            email=ADMIN["email"],
            password_hash=hash_password(ADMIN["password"]),
            full_name="مدیر سامانه",
            role="admin",
        )
        root = User(
            email=OTHER_ADMIN["email"],
            password_hash=hash_password(OTHER_ADMIN["password"]),
            full_name="مدیر دوم",
            role="admin",
        )
        guest = User(
            email=GUEST["email"],
            password_hash=hash_password(GUEST["password"]),
            full_name="مهمان کاشان",
            role="guest",
        )
        session.add_all([admin, root, guest])
        await session.commit()
        ids = {"admin": str(admin.id), "root": str(root.id), "guest": str(guest.id)}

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


async def _token(client: AsyncClient, credentials: dict) -> str:
    response = await client.post("/api/v1/auth/login", json=credentials)
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def _headers(token: str, key: str | None = None) -> dict:
    headers = {"Authorization": f"Bearer {token}"}
    if key is not None:
        headers["Idempotency-Key"] = key
    return headers


def test_ban_requires_authentication_and_an_idempotency_key():
    async def scenario():
        async with seeded_client() as (client, ids):
            anonymous = await client.patch(
                f"/api/v1/users/{ids['guest']}/ban",
                headers={"Idempotency-Key": str(uuid.uuid4())},
            )
            assert anonymous.status_code == 401, anonymous.text

            token = await _token(client, ADMIN)
            missing_key = await client.patch(
                f"/api/v1/users/{ids['guest']}/ban", headers=_headers(token)
            )
            assert missing_key.status_code == 422, missing_key.text

    asyncio.run(scenario())


def test_guests_and_hosts_cannot_ban():
    async def scenario():
        async with seeded_client() as (client, ids):
            token = await _token(client, GUEST)
            response = await client.patch(
                f"/api/v1/users/{ids['admin']}/ban",
                headers=_headers(token, str(uuid.uuid4())),
            )
            assert response.status_code == 403, response.text

    asyncio.run(scenario())


def test_admin_bans_a_guest_and_the_account_stops_working():
    async def scenario():
        async with seeded_client() as (client, ids):
            admin_token = await _token(client, ADMIN)
            guest_token = await _token(client, GUEST)

            response = await client.patch(
                f"/api/v1/users/{ids['guest']}/ban",
                headers=_headers(admin_token, str(uuid.uuid4())),
            )
            assert response.status_code == 200, response.text
            assert response.json()["is_active"] is False

            # The existing token stops working on the next request.
            mine = await client.get(
                "/api/v1/bookings/mine", headers=_headers(guest_token)
            )
            assert mine.status_code == 401, mine.text

            # And a fresh login is refused.
            login = await client.post("/api/v1/auth/login", json=GUEST)
            assert login.status_code == 403, login.text

            users = await client.get("/api/v1/users/", headers=_headers(admin_token))
            rows = {row["email"]: row for row in users.json()}
            assert rows[GUEST["email"]]["is_active"] is False
            assert rows[ADMIN["email"]]["is_active"] is True

    asyncio.run(scenario())


def test_ban_is_idempotent_and_unknown_user_is_404():
    async def scenario():
        async with seeded_client() as (client, ids):
            token = await _token(client, ADMIN)
            key = str(uuid.uuid4())

            first = await client.patch(
                f"/api/v1/users/{ids['guest']}/ban", headers=_headers(token, key)
            )
            assert first.status_code == 200, first.text

            replay = await client.patch(
                f"/api/v1/users/{ids['guest']}/ban", headers=_headers(token, key)
            )
            assert replay.status_code == 200, replay.text
            assert replay.json()["is_active"] is False

            missing = await client.patch(
                f"/api/v1/users/{uuid.uuid4()}/ban",
                headers=_headers(token, str(uuid.uuid4())),
            )
            assert missing.status_code == 404, missing.text

    asyncio.run(scenario())


def test_an_admin_cannot_ban_self_or_another_admin():
    async def scenario():
        async with seeded_client() as (client, ids):
            token = await _token(client, ADMIN)

            self_ban = await client.patch(
                f"/api/v1/users/{ids['admin']}/ban",
                headers=_headers(token, str(uuid.uuid4())),
            )
            assert self_ban.status_code == 409, self_ban.text

            peer_ban = await client.patch(
                f"/api/v1/users/{ids['root']}/ban",
                headers=_headers(token, str(uuid.uuid4())),
            )
            assert peer_ban.status_code == 409, peer_ban.text

    asyncio.run(scenario())


def test_admin_page_offers_the_ban_action():
    async def scenario():
        async with seeded_client() as (client, _ids):
            body = (await client.get("/admin")).text
            assert "مسدود کردن" in body
            assert "data-ban-user" in body
            assert "/ban" in body
            assert "Idempotency-Key" in body

    asyncio.run(scenario())
