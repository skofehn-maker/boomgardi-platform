import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  requireAdmin,
  requireAuth,
  requireIdempotencyKey,
  type AuthenticatedRequest,
} from '../auth.js';
import {
  listingImages,
  listings,
  rooms,
  serializeListing,
  type Listing,
  type Room,
} from '../store.js';

const router = Router();

router.post('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const currentUser = req.user!;

  for (const existing of listings.values()) {
    if (existing.host_id === currentUser.id && existing.idempotency_key === idempotencyKey) {
      res.status(201).json(serializeListing(existing));
      return;
    }
  }

  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description : null;
  const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
  const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
  const imageUrls: string[] = Array.isArray(req.body?.image_urls) ? req.body.image_urls : [];

  if (title.length < 3 || title.length > 200) {
    res.status(422).json({ detail: 'عنوان اقامتگاه باید بین ۳ تا ۲۰۰ کاراکتر باشد' });
    return;
  }
  if (city.length < 2 || city.length > 100) {
    res.status(422).json({ detail: 'نام شهر باید بین ۲ تا ۱۰۰ کاراکتر باشد' });
    return;
  }
  if (address.length < 3 || address.length > 255) {
    res.status(422).json({ detail: 'نشانی باید بین ۳ تا ۲۵۵ کاراکتر باشد' });
    return;
  }

  const listing: Listing = {
    id: randomUUID(),
    host_id: currentUser.id,
    title,
    description,
    city,
    address,
    status: 'draft',
    idempotency_key: idempotencyKey,
    created_at: new Date().toISOString(),
  };

  listings.set(listing.id, listing);

  for (const imageUrl of imageUrls) {
    if (typeof imageUrl === 'string' && imageUrl.trim()) {
      const imgId = randomUUID();
      listingImages.set(imgId, {
        id: imgId,
        listing_id: listing.id,
        image_url: imageUrl.trim(),
      });
    }
  }

  res.status(201).json(serializeListing(listing));
});

router.get('/mine', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentUser = req.user!;
  const result = Array.from(listings.values())
    .filter((l) => l.host_id === currentUser.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(serializeListing);
  res.json(result);
});

router.patch('/:listingId/publish', requireAuth, (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const listing = listings.get(String(req.params.listingId));
  if (!listing) {
    res.status(404).json({ detail: 'اقامتگاه یافت نشد' });
    return;
  }
  if (listing.host_id !== req.user!.id) {
    res.status(403).json({ detail: 'فقط میزبان این اقامتگاه می‌تواند آن را منتشر کند' });
    return;
  }
  if (listing.status === 'archived') {
    res.status(409).json({ detail: 'اقامتگاه بایگانی‌شده قابل انتشار نیست' });
    return;
  }

  if (listing.status !== 'published') {
    listing.status = 'published';
  }

  res.json(serializeListing(listing));
});

router.get('/admin', requireAdmin, (_req, res) => {
  const result = Array.from(listings.values())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(serializeListing);
  res.json(result);
});

router.post('/:listingId/rooms', requireAuth, (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const listing = listings.get(String(req.params.listingId));
  if (!listing) {
    res.status(404).json({ detail: 'اقامتگاه یافت نشد' });
    return;
  }
  if (listing.host_id !== req.user!.id) {
    res.status(403).json({ detail: 'فقط میزبان این اقامتگاه می‌تواند اتاق اضافه کند' });
    return;
  }

  for (const existing of rooms.values()) {
    if (existing.listing_id === listing.id && existing.idempotency_key === idempotencyKey) {
      res.status(201).json({
        id: existing.id,
        listing_id: existing.listing_id,
        name: existing.name,
        capacity: existing.capacity,
        price_per_night: existing.price_per_night,
      });
      return;
    }
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const capacity = Number(req.body?.capacity);
  const pricePerNight = Number(req.body?.price_per_night);

  if (name.length < 1 || name.length > 150) {
    res.status(422).json({ detail: 'نام اتاق الزامی است' });
    return;
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
    res.status(422).json({ detail: 'ظرفیت اتاق باید بین ۱ تا ۵۰ نفر باشد' });
    return;
  }
  if (!Number.isFinite(pricePerNight) || pricePerNight <= 0) {
    res.status(422).json({ detail: 'قیمت هر شب باید بیشتر از صفر باشد' });
    return;
  }

  const room: Room = {
    id: randomUUID(),
    listing_id: listing.id,
    name,
    capacity,
    price_per_night: pricePerNight,
    idempotency_key: idempotencyKey,
  };
  rooms.set(room.id, room);

  res.status(201).json({
    id: room.id,
    listing_id: room.listing_id,
    name: room.name,
    capacity: room.capacity,
    price_per_night: room.price_per_night,
  });
});

router.get('/', (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
  const maxPriceRaw = typeof req.query.max_price === 'string' ? Number(req.query.max_price) : NaN;
  const hasMaxPrice = req.query.max_price !== undefined && req.query.max_price !== '' && Number.isFinite(maxPriceRaw);

  const result = Array.from(listings.values())
    .filter((l) => l.status === 'published')
    .filter((l) => !city || l.city.toLowerCase().includes(city))
    .filter((l) => {
      if (!hasMaxPrice) return true;
      return Array.from(rooms.values()).some(
        (r) => r.listing_id === l.id && r.price_per_night <= maxPriceRaw,
      );
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(serializeListing);

  res.json(result);
});

router.get('/:listingId', (req, res) => {
  const listing = listings.get(req.params.listingId);
  if (!listing || listing.status !== 'published') {
    res.status(404).json({ detail: 'اقامتگاه یافت نشد' });
    return;
  }
  res.json(serializeListing(listing));
});

export default router;
