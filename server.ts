import 'dotenv/config';
import path from 'node:path';
import express from 'express';

import authRouter from './src/routes/auth.js';
import usersRouter from './src/routes/users.js';
import listingsRouter from './src/routes/listings.js';
import roomsRouter from './src/routes/rooms.js';
import bookingsRouter from './src/routes/bookings.js';
import notificationsRouter from './src/routes/notifications.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use(express.json());
app.set('view engine', 'ejs');
app.set('views', path.join(process.cwd(), 'views'));

app.use('/static', express.static(path.join(process.cwd(), 'public')));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/listings', listingsRouter);
app.use('/api/v1/rooms', roomsRouter);
app.use('/api/v1/bookings', bookingsRouter);
app.use('/api/v1/notifications', notificationsRouter);

app.get('/health', (_req, res) => {
  res.json({ status: 'healthy' });
});

app.get('/', (_req, res) => {
  res.render('index');
});

app.get('/login', (_req, res) => {
  res.render('login');
});

app.get('/register', (_req, res) => {
  res.render('register');
});

app.get('/admin', (_req, res) => {
  res.render('admin');
});

app.get('/profile', (_req, res) => {
  res.render('profile');
});

app.get('/payment/:booking_id', (_req, res) => {
  res.render('payment');
});

app.get('/host', (_req, res) => {
  res.render('host_dashboard');
});

app.get('/host/bookings', (_req, res) => {
  res.render('host_bookings');
});

app.get('/profile/bookings', (_req, res) => {
  res.render('profile_bookings');
});

app.get('/listings/:listing_id', (_req, res) => {
  res.render('listing_detail');
});

app.listen(PORT, HOST, () => {
  console.log(`Boomgardi server running on http://${HOST}:${PORT}`);
});
