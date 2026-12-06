import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  requireAdmin,
  requireIdempotencyKey,
  requireRoles,
  type AuthenticatedRequest,
} from '../auth.js';
import {
  addNotification,
  bookings,
  listings,
  rooms,
  users,
  type Booking,
} from '../store.js';

const router = Router();
const BLOCKING_STATUSES = new Set(['pending', 'confirmed']);

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function priceFor(checkIn: string, checkOut: string, pricePerNight: number | undefined): number {
  const nights = Math.round(
    (Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000,
  );
  return Math.round(Math.max(nights, 0) * Number(pricePerNight || 0) * 100) / 100;
}

function hasOverlap(roomId: string, checkIn: string, checkOut: string, excludeBookingId?: string): boolean {
  for (const b of bookings.values()) {
    if (b.room_id !== roomId) continue;
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (!BLOCKING_STATUSES.has(b.status)) continue;
    if (b.check_in < checkOut && b.check_out > checkIn) {
      return true;
    }
  }
  return false;
}

router.post('/', requireRoles('guest'), (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const currentUser = req.user!;
  const roomId = typeof req.body?.room_id === 'string' ? req.body.room_id : '';
  const checkIn = req.body?.check_in;
  const checkOut = req.body?.check_out;

  if (!roomId || !isIsoDate(checkIn) || !isIsoDate(checkOut)) {
    res.status(422).json({ detail: 'اطلاعات رزرو معتبر نیست' });
    return;
  }

  if (checkOut <= checkIn) {
    res.status(422).json({ detail: 'تاریخ خروج باید بعد از تاریخ ورود باشد' });
    return;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (checkIn < todayIso) {
    res.status(422).json({ detail: 'تاریخ ورود نمی‌تواند در گذشته باشد' });
    return;
  }

  for (const existing of bookings.values()) {
    if (existing.guest_id === currentUser.id && existing.idempotency_key === idempotencyKey) {
      const existingRoom = rooms.get(existing.room_id);
      res.status(201).json({
        ...existing,
        total_price: priceFor(existing.check_in, existing.check_out, existingRoom?.price_per_night),
      });
      return;
    }
  }

  const room = rooms.get(roomId);
  if (!room) {
    res.status(404).json({ detail: 'اتاق یافت نشد' });
    return;
  }

  const listing = listings.get(room.listing_id);
  if (!listing || listing.status !== 'published') {
    res.status(404).json({ detail: 'این اتاق برای رزرو در دسترس نیست' });
    return;
  }

  if (hasOverlap(room.id, checkIn, checkOut)) {
    res.status(409).json({ detail: 'این اتاق در بازه انتخاب‌شده قبلاً رزرو شده است' });
    return;
  }

  const booking: Booking = {
    id: randomUUID(),
    room_id: room.id,
    guest_id: currentUser.id,
    check_in: checkIn,
    check_out: checkOut,
    status: 'confirmed',
    idempotency_key: idempotencyKey,
    created_at: new Date().toISOString(),
  };

  bookings.set(booking.id, booking);
  addNotification(listing.host_id, `رزرو جدید برای «${listing.title}» ثبت شد.`);

  res.status(201).json({
    ...booking,
    total_price: priceFor(checkIn, checkOut, room.price_per_night),
  });
});

router.get('/check-availability', (req, res) => {
  const roomId = typeof req.query.room_id === 'string' ? req.query.room_id : '';
  const checkIn = req.query.check_in;
  const checkOut = req.query.check_out;

  if (!roomId || !isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
    res.json({ available: false, is_available: false });
    return;
  }

  const available = !hasOverlap(roomId, checkIn, checkOut);
  res.json({ available, is_available: available });
});

router.get('/all', requireAdmin, (_req, res) => {
  const rows = Array.from(bookings.values())
    .sort((a, b) => b.check_in.localeCompare(a.check_in) || b.created_at.localeCompare(a.created_at))
    .map((booking) => {
      const room = rooms.get(booking.room_id);
      const listing = room ? listings.get(room.listing_id) : undefined;
      const guest = users.get(booking.guest_id);
      const host = listing ? users.get(listing.host_id) : undefined;

      return {
        id: booking.id,
        room_id: booking.room_id,
        guest_id: booking.guest_id,
        guest_name: guest?.full_name ?? null,
        guest_email: guest?.email ?? '',
        host_name: host?.full_name ?? null,
        host_email: host?.email ?? '',
        listing_id: listing?.id ?? '',
        listing_title: listing?.title ?? '',
        room_name: room?.name ?? '',
        check_in: booking.check_in,
        check_out: booking.check_out,
        status: booking.status,
        created_at: booking.created_at,
      };
    });

  res.json(rows);
});

router.get('/host', requireRoles('host'), (req: AuthenticatedRequest, res) => {
  const currentUser = req.user!;
  const rows = Array.from(bookings.values())
    .filter((booking) => {
      const room = rooms.get(booking.room_id);
      const listing = room ? listings.get(room.listing_id) : undefined;
      return listing?.host_id === currentUser.id;
    })
    .sort((a, b) => b.check_in.localeCompare(a.check_in) || b.created_at.localeCompare(a.created_at))
    .map((booking) => {
      const room = rooms.get(booking.room_id)!;
      const listing = listings.get(room.listing_id)!;
      const guest = users.get(booking.guest_id);

      return {
        id: booking.id,
        room_id: booking.room_id,
        guest_id: booking.guest_id,
        check_in: booking.check_in,
        check_out: booking.check_out,
        status: booking.status,
        created_at: booking.created_at,
        guest_name: guest?.full_name ?? null,
        guest_email: guest?.email ?? '',
        room_name: room.name,
        listing_id: listing.id,
        listing_title: listing.title,
      };
    });

  res.json(rows);
});

router.get('/mine', requireRoles('guest', 'host'), (req: AuthenticatedRequest, res) => {
  const currentUser = req.user!;
  const rows = Array.from(bookings.values())
    .filter((booking) => booking.guest_id === currentUser.id)
    .sort((a, b) => b.check_in.localeCompare(a.check_in) || b.created_at.localeCompare(a.created_at))
    .map((booking) => {
      const room = rooms.get(booking.room_id);
      const listing = room ? listings.get(room.listing_id) : undefined;
      const pricePerNight = room?.price_per_night ?? 0;

      return {
        id: booking.id,
        room_id: booking.room_id,
        check_in: booking.check_in,
        check_out: booking.check_out,
        status: booking.status,
        created_at: booking.created_at,
        room_name: room?.name ?? '',
        price_per_night: pricePerNight,
        total_price: priceFor(booking.check_in, booking.check_out, pricePerNight),
        listing_id: listing?.id ?? '',
        listing_title: listing?.title ?? '',
        listing_city: listing?.city ?? '',
      };
    });

  res.json(rows);
});

router.patch('/:bookingId/confirm', requireRoles('host'), (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const booking = bookings.get(String(req.params.bookingId));
  const room = booking ? rooms.get(booking.room_id) : undefined;
  const listing = room ? listings.get(room.listing_id) : undefined;

  if (!booking || !listing) {
    res.status(404).json({ detail: 'رزرو یافت نشد' });
    return;
  }
  if (listing.host_id !== req.user!.id) {
    res.status(403).json({ detail: 'این رزرو مربوط به اقامتگاه شما نیست' });
    return;
  }
  if (booking.status === 'cancelled') {
    res.status(409).json({ detail: 'رزرو لغوشده قابل تأیید نیست' });
    return;
  }

  if (booking.status !== 'confirmed') {
    booking.status = 'confirmed';
    addNotification(booking.guest_id, `رزرو «${listing.title}» تأیید شد.`);
  }

  res.json(booking);
});

router.patch('/:bookingId/cancel', requireRoles('guest', 'host'), (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const booking = bookings.get(String(req.params.bookingId));
  const room = booking ? rooms.get(booking.room_id) : undefined;
  const listing = room ? listings.get(room.listing_id) : undefined;

  if (!booking || !listing) {
    res.status(404).json({ detail: 'رزرو یافت نشد' });
    return;
  }
  if (booking.guest_id !== req.user!.id && listing.host_id !== req.user!.id) {
    res.status(403).json({ detail: 'این رزرو مربوط به شما نیست' });
    return;
  }

  if (booking.status !== 'cancelled') {
    booking.status = 'cancelled';
    const recipient = req.user!.id === booking.guest_id ? listing.host_id : booking.guest_id;
    addNotification(recipient, `رزرو «${listing.title}» لغو شد.`);
  }

  res.json(booking);
});

router.patch('/:bookingId/pay', requireRoles('guest'), (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const booking = bookings.get(String(req.params.bookingId));
  const room = booking ? rooms.get(booking.room_id) : undefined;
  const listing = room ? listings.get(room.listing_id) : undefined;

  if (!booking || !listing) {
    res.status(404).json({ detail: 'رزرو یافت نشد' });
    return;
  }
  if (booking.guest_id !== req.user!.id && listing.host_id !== req.user!.id) {
    res.status(403).json({ detail: 'این رزرو مربوط به شما نیست' });
    return;
  }
  if (booking.status === 'cancelled') {
    res.status(409).json({ detail: 'رزرو لغوشده قابل پرداخت نیست' });
    return;
  }

  if (booking.status !== 'confirmed') {
    for (const other of bookings.values()) {
      if (
        other.room_id === booking.room_id &&
        other.id !== booking.id &&
        other.status === 'confirmed' &&
        other.check_in < booking.check_out &&
        other.check_out > booking.check_in
      ) {
        res.status(400).json({ detail: 'این اتاق در تاریخ انتخابی قبلاً رزرو شده است.' });
        return;
      }
    }

    booking.status = 'confirmed';
    addNotification(booking.guest_id, `پرداخت رزرو «${listing.title}» انجام شد و رزرو تأیید شد.`);
  }

  res.json(booking);
});

export default router;
