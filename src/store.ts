import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';

export type UserRole = 'admin' | 'host' | 'guest';
export type ListingStatus = 'draft' | 'published' | 'archived';
export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Listing {
  id: string;
  host_id: string;
  title: string;
  description: string | null;
  city: string;
  address: string;
  status: ListingStatus;
  idempotency_key: string | null;
  created_at: string;
}

export interface ListingImage {
  id: string;
  listing_id: string;
  image_url: string;
}

export interface Room {
  id: string;
  listing_id: string;
  name: string;
  capacity: number;
  price_per_night: number;
  idempotency_key: string | null;
}

export interface Booking {
  id: string;
  room_id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  status: BookingStatus;
  idempotency_key: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export const users = new Map<string, User>();
export const listings = new Map<string, Listing>();
export const listingImages = new Map<string, ListingImage>();
export const rooms = new Map<string, Room>();
export const bookings = new Map<string, Booking>();
export const notifications: Notification[] = [];

export function findUserByEmail(email: string): User | undefined {
  const normalized = email.trim().toLowerCase();
  for (const user of users.values()) {
    if (user.email === normalized) {
      return user;
    }
  }
  return undefined;
}

export function serializeUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    is_active: user.is_active,
    created_at: user.created_at,
  };
}

export function serializeListing(listing: Listing) {
  const listingRooms = Array.from(rooms.values())
    .filter((r) => r.listing_id === listing.id)
    .map((r) => ({
      id: r.id,
      listing_id: r.listing_id,
      name: r.name,
      capacity: r.capacity,
      price_per_night: r.price_per_night,
    }));

  const images = Array.from(listingImages.values())
    .filter((img) => img.listing_id === listing.id)
    .map((img) => ({
      id: img.id,
      listing_id: img.listing_id,
      image_url: img.image_url,
    }));

  return {
    id: listing.id,
    host_id: listing.host_id,
    title: listing.title,
    description: listing.description,
    city: listing.city,
    address: listing.address,
    status: listing.status,
    created_at: listing.created_at,
    rooms: listingRooms,
    images,
  };
}

export function addNotification(userId: string, message: string): Notification {
  const item: Notification = {
    id: randomUUID(),
    user_id: userId,
    message,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  notifications.push(item);
  return item;
}

function seedInitialData() {
  if (users.size > 0) return;

  const now = new Date().toISOString();

  const adminId = randomUUID();
  const hostId = randomUUID();
  const guestId = randomUUID();

  users.set(adminId, {
    id: adminId,
    email: 'admin@boom.local',
    password_hash: bcrypt.hashSync('Admin@1234', 10),
    full_name: 'مدیر سامانه',
    role: 'admin',
    is_active: true,
    created_at: now,
  });

  users.set(hostId, {
    id: hostId,
    email: 'host@boom.local',
    password_hash: bcrypt.hashSync('Host@1234', 10),
    full_name: 'میزبان بوم',
    role: 'host',
    is_active: true,
    created_at: now,
  });

  users.set(guestId, {
    id: guestId,
    email: 'guest@boom.local',
    password_hash: bcrypt.hashSync('Guest@1234', 10),
    full_name: 'کاربر مهمان',
    role: 'guest',
    is_active: true,
    created_at: now,
  });

  const sampleListings: Array<{
    title: string;
    description: string;
    city: string;
    address: string;
    status: ListingStatus;
    rooms: Array<{ name: string; capacity: number; price_per_night: number }>;
  }> = [
    {
      title: 'اقامتگاه بومگردی کلبه جنگلی ماسال',
      description: 'کلبه چوبی دنج در ارتفاعات ییلاقی ماسال با چشم‌انداز اقیانوس ابر و صبحانه محلی.',
      city: 'ماسال، گیلان',
      address: 'جاده ییلاقات اولسبلنگاه، کیلومتر ۱۲',
      status: 'published',
      rooms: [
        { name: 'اتاق شاه‌نشین چوبی', capacity: 4, price_per_night: 1850000 },
        { name: 'اتاق بهارنارنج', capacity: 2, price_per_night: 1250000 },
      ],
    },
    {
      title: 'خانه سنتی خشت و آفتاب یزد',
      description: 'خانه تاریخی قاجاری با حیاط مرکزی، حوض فیروزه‌ای و بادگیر سنتی در بافت قدیمی یزد.',
      city: 'یزد',
      address: 'محله فهادان، کوچه حمام گلبو، پلاک ۱۴',
      status: 'published',
      rooms: [
        { name: 'اتاق پنج‌دری', capacity: 3, price_per_night: 1450000 },
        { name: 'سوئیت بادگیر', capacity: 5, price_per_night: 2400000 },
      ],
    },
    {
      title: 'بومگردی باغ نارنج شیراز',
      description: 'عمارت سنتی با ایوان رو به باغ مرکبات و دسترسی آسان به بافت تاریخی شیراز.',
      city: 'شیراز',
      address: 'محله سنگ سیاه، کوچه پشت باغ، پلاک ۸',
      status: 'published',
      rooms: [
        { name: 'اتاق ترنج', capacity: 2, price_per_night: 1600000 },
        { name: 'اتاق نسترن', capacity: 4, price_per_night: 2150000 },
      ],
    },
  ];

  let firstRoomId: string | null = null;
  sampleListings.forEach((item, idx) => {
    const listingId = randomUUID();
    const createdAt = new Date(Date.now() - (idx + 1) * 3600 * 1000).toISOString();
    listings.set(listingId, {
      id: listingId,
      host_id: hostId,
      title: item.title,
      description: item.description,
      city: item.city,
      address: item.address,
      status: item.status,
      idempotency_key: null,
      created_at: createdAt,
    });

    item.rooms.forEach((r) => {
      const roomId = randomUUID();
      if (!firstRoomId) firstRoomId = roomId;
      rooms.set(roomId, {
        id: roomId,
        listing_id: listingId,
        name: r.name,
        capacity: r.capacity,
        price_per_night: r.price_per_night,
        idempotency_key: null,
      });
    });
  });

  if (firstRoomId) {
    const checkInDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const checkOutDate = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
    const bookingId = randomUUID();
    bookings.set(bookingId, {
      id: bookingId,
      room_id: firstRoomId,
      guest_id: guestId,
      check_in: checkInDate,
      check_out: checkOutDate,
      status: 'pending',
      idempotency_key: null,
      created_at: now,
    });
  }

  addNotification(guestId, 'به سامانه بومگردی خوش آمدید! اقامتگاه‌های منتخب آماده رزرو هستند.');
  addNotification(hostId, 'اقامتگاه‌های شما با موفقیت در سامانه منتشر شده‌اند.');
}

seedInitialData();
