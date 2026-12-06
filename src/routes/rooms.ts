import { Router } from 'express';
import { bookings, listings, rooms, users } from '../store.js';

const router = Router();

router.get('/:roomId', (req, res) => {
  const room = rooms.get(req.params.roomId);
  if (!room) {
    res.status(404).json({ detail: 'اتاق یافت نشد' });
    return;
  }

  const listing = listings.get(room.listing_id);
  const host = listing ? users.get(listing.host_id) : undefined;

  res.json({
    id: room.id,
    name: room.name,
    capacity: room.capacity,
    price_per_night: room.price_per_night,
    listing_id: listing ? listing.id : null,
    listing_title: listing ? listing.title : null,
    host_name: host ? host.full_name : null,
  });
});

router.get('/:roomId/booked-dates', (req, res) => {
  const room = rooms.get(req.params.roomId);
  if (!room) {
    res.status(404).json({ detail: 'اتاق یافت نشد' });
    return;
  }

  const roomBookings = Array.from(bookings.values()).filter(
    (b) => b.room_id === room.id && (b.status === 'pending' || b.status === 'confirmed'),
  );

  const bookedSet = new Set<string>();
  const ranges: Array<{ check_in: string; check_out: string }> = [];

  for (const booking of roomBookings) {
    ranges.push({ check_in: booking.check_in, check_out: booking.check_out });
    let currentMs = Date.parse(`${booking.check_in}T00:00:00Z`);
    const endMs = Date.parse(`${booking.check_out}T00:00:00Z`);
    while (currentMs < endMs) {
      bookedSet.add(new Date(currentMs).toISOString().slice(0, 10));
      currentMs += 86400000;
    }
  }

  res.json({
    booked_dates: Array.from(bookedSet).sort(),
    ranges,
  });
});

export default router;
