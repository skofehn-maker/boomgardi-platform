import { Router } from 'express';
import {
  hashPassword,
  requireAdmin,
  requireAuth,
  requireIdempotencyKey,
  type AuthenticatedRequest,
} from '../auth.js';
import { serializeUser, users } from '../store.js';

const router = Router();

router.get('/', requireAdmin, (_req, res) => {
  const list = Array.from(users.values())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(serializeUser);
  res.json(list);
});

router.put('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const currentUser = req.user!;
  const hasFullName = Object.prototype.hasOwnProperty.call(req.body ?? {}, 'full_name');
  const rawFullName = hasFullName
    ? (typeof req.body.full_name === 'string' ? req.body.full_name.trim() || null : null)
    : undefined;
  const rawPassword = typeof req.body?.password === 'string' && req.body.password.length > 0
    ? req.body.password
    : undefined;

  if (rawPassword !== undefined && (rawPassword.length < 8 || rawPassword.length > 128)) {
    res.status(422).json({ detail: 'رمز عبور باید بین ۸ تا ۱۲۸ کاراکتر باشد' });
    return;
  }

  if (rawFullName === undefined && rawPassword === undefined) {
    res.status(422).json({ detail: 'دست‌کم یکی از نام یا گذرواژه باید ارسال شود' });
    return;
  }

  if (rawFullName !== undefined) {
    currentUser.full_name = rawFullName;
  }
  if (rawPassword !== undefined) {
    currentUser.password_hash = hashPassword(rawPassword);
  }

  res.json(serializeUser(currentUser));
});

router.patch('/:userId/ban', requireAdmin, (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const target = users.get(String(req.params.userId));
  if (!target) {
    res.status(404).json({ detail: 'کاربر یافت نشد' });
    return;
  }
  if (target.id === req.user!.id) {
    res.status(409).json({ detail: 'حساب خودتان را نمی‌توانید مسدود کنید' });
    return;
  }
  if (target.role === 'admin') {
    res.status(409).json({ detail: 'حساب مدیران دیگر قابل مسدودسازی نیست' });
    return;
  }

  if (target.is_active) {
    target.is_active = false;
  }

  res.json(serializeUser(target));
});

export default router;
