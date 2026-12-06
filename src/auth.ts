import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { users, type User, type UserRole } from './store.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-change-in-production';
export const JWT_ALGORITHM = (process.env.JWT_ALGORITHM || 'HS256') as jwt.Algorithm;
export const ACCESS_TOKEN_EXPIRE_MINUTES = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES) || 30;

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(plainPassword: string, hashedPassword: string): boolean {
  if (!hashedPassword) return false;
  try {
    return bcrypt.compareSync(plainPassword, hashedPassword);
  } catch {
    return false;
  }
}

export function createAccessToken(payload: {
  sub: string;
  email: string;
  role: UserRole;
  name: string | null;
}): string {
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: ACCESS_TOKEN_EXPIRE_MINUTES * 60,
  });
}

export function decodeAccessToken(token: string): jwt.JwtPayload {
  const decoded = jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
  if (typeof decoded === 'string') {
    throw new Error('Invalid token payload');
  }
  return decoded;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401)
      .set('WWW-Authenticate', 'Bearer')
      .json({ detail: 'توکن دسترسی ارسال نشده است' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401)
      .set('WWW-Authenticate', 'Bearer')
      .json({ detail: 'توکن دسترسی ارسال نشده است' });
    return;
  }

  let subject: string | undefined;
  try {
    const payload = decodeAccessToken(token);
    subject = typeof payload.sub === 'string' ? payload.sub : undefined;
  } catch {
    res.status(401)
      .set('WWW-Authenticate', 'Bearer')
      .json({ detail: 'توکن دسترسی نامعتبر یا منقضی شده است' });
    return;
  }

  if (!subject) {
    res.status(401)
      .set('WWW-Authenticate', 'Bearer')
      .json({ detail: 'اعتبارنامه نامعتبر است' });
    return;
  }

  const user = users.get(subject);
  if (!user || !user.is_active) {
    res.status(401)
      .set('WWW-Authenticate', 'Bearer')
      .json({ detail: 'حساب کاربری یافت نشد یا غیرفعال است' });
    return;
  }

  req.user = user;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ detail: 'این بخش فقط برای مدیران سامانه در دسترس است' });
      return;
    }
    next();
  });
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ detail: 'این بخش برای نقش حساب شما در دسترس نیست' });
        return;
      }
      next();
    });
  };
}

export function requireIdempotencyKey(req: Request, res: Response): string | null {
  const key = req.get('Idempotency-Key');
  if (!key || key.length < 8 || key.length > 128) {
    res.status(422).json({ detail: 'هدر Idempotency-Key الزامی است و باید بین ۸ تا ۱۲۸ کاراکتر باشد' });
    return null;
  }
  return key;
}
