import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  ACCESS_TOKEN_EXPIRE_MINUTES,
  createAccessToken,
  hashPassword,
  verifyPassword,
} from '../auth.js';
import { findUserByEmail, serializeUser, users, type User } from '../store.js';

const router = Router();

router.post('/register', (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawFullName = typeof req.body?.full_name === 'string' ? req.body.full_name.trim() : '';
  const role = req.body?.role === 'host' ? 'host' : req.body?.role === 'guest' || req.body?.role === undefined ? 'guest' : null;

  if (rawEmail.length < 3 || rawEmail.length > 255) {
    res.status(422).json({ detail: 'ایمیل معتبر وارد کنید' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(422).json({ detail: 'رمز عبور باید حداقل ۸ کاراکتر باشد' });
    return;
  }
  if (role === null) {
    res.status(422).json({ detail: 'نقش انتخاب‌شده معتبر نیست' });
    return;
  }

  if (findUserByEmail(rawEmail)) {
    res.status(400).json({ detail: 'این ایمیل قبلاً ثبت شده است' });
    return;
  }

  const newUser: User = {
    id: randomUUID(),
    email: rawEmail,
    password_hash: hashPassword(password),
    full_name: rawFullName || null,
    role,
    is_active: true,
    created_at: new Date().toISOString(),
  };

  users.set(newUser.id, newUser);
  res.status(201).json(serializeUser(newUser));
});

router.post('/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const user = findUserByEmail(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401)
      .set('WWW-Authenticate', 'Bearer')
      .json({ detail: 'ایمیل یا رمز عبور اشتباه است' });
    return;
  }

  if (!user.is_active) {
    res.status(403).json({ detail: 'این حساب کاربری غیرفعال شده است' });
    return;
  }

  const accessToken = createAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.full_name,
  });

  res.json({
    access_token: accessToken,
    token_type: 'bearer',
    expires_in: ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    role: user.role,
    user: serializeUser(user),
  });
});

export default router;
