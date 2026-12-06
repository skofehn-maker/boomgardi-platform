import { Router } from 'express';
import {
  requireAuth,
  requireIdempotencyKey,
  type AuthenticatedRequest,
} from '../auth.js';
import { notifications } from '../store.js';

const router = Router();

router.get('/unread', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentUser = req.user!;
  const unread = notifications
    .filter((n) => n.user_id === currentUser.id && !n.is_read)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(({ id, message, is_read, created_at }) => ({ id, message, is_read, created_at }));

  res.json(unread);
});

router.get('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentUser = req.user!;
  const rawLimit = Number(req.query.limit ?? 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 50) : 10;

  const latest = notifications
    .filter((n) => n.user_id === currentUser.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map(({ id, message, is_read, created_at }) => ({ id, message, is_read, created_at }));

  res.json(latest);
});

router.patch('/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const idempotencyKey = requireIdempotencyKey(req, res);
  if (!idempotencyKey) return;

  const currentUser = req.user!;
  let updated = 0;
  for (const n of notifications) {
    if (n.user_id === currentUser.id && !n.is_read) {
      n.is_read = true;
      updated += 1;
    }
  }

  res.json({ updated });
});

export default router;
