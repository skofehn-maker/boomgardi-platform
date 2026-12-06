"""Room endpoints.

``GET /api/v1/rooms/{id}`` returns a room together with its listing title and
host name so the payment page can render a booking summary without extra calls.
"""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.listing import Listing, Room
from app.models.user import User

router = APIRouter()


@router.get("/{room_id}", summary="Room detail with listing and host")
async def get_room(
    room_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> dict:
    room = await db.get(Room, room_id)
    if room is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="اتاق یافت نشد")

    listing = await db.get(Listing, room.listing_id)
    host = await db.get(User, listing.host_id) if listing is not None else None

    return {
        "id": str(room.id),
        "name": room.name,
        "capacity": room.capacity,
        "price_per_night": room.price_per_night,
        "listing_id": str(listing.id) if listing is not None else None,
        "listing_title": listing.title if listing is not None else None,
        "host_name": host.full_name if host is not None else None,
    }
