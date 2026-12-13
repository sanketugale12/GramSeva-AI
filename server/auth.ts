import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from './db.ts';

// Ephemeral fallback secret per process when JWT_SECRET_KEY is not injected via environment.
const FALLBACK_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return process.env.JWT_SECRET_KEY || FALLBACK_JWT_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, expectedHex] = storedHash.split(':');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function normalizePhoneLast10(phone: string): string {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

export function hashResetOtp(otp: string, saltHex = crypto.randomBytes(16).toString('hex')): string {
  const digest = crypto.createHmac('sha256', getJwtSecret()).update(`${saltHex}:${otp}`).digest('hex');
  return `${saltHex}:${digest}`;
}

export function verifyResetOtp(otp: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [saltHex, expectedHex] = storedHash.split(':');
  const actualHex = crypto.createHmac('sha256', getJwtSecret()).update(`${saltHex}:${otp}`).digest('hex');
  const actualBuf = Buffer.from(actualHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function signPhoneVerificationToken(phoneLast10: string): string {
  const exp = Math.floor(Date.now() / 1000) + 15 * 60;
  const payload = base64UrlEncode(JSON.stringify({ phone: phoneLast10, purpose: 'register', exp }));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', getJwtSecret()).update(`phone-verify:${payload}`).digest()
  );
  return `${payload}.${sig}`;
}

export function verifyPhoneVerificationToken(token: string, expectedPhoneLast10: string): boolean {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getJwtSecret()).update(`phone-verify:${payload}`).digest()
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return false;
    }
    const decoded = JSON.parse(base64UrlDecode(payload)) as {
      phone?: string;
      purpose?: string;
      exp?: number;
    };
    if (decoded.purpose !== 'register') return false;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return false;
    return decoded.phone === expectedPhoneLast10;
  } catch {
    return false;
  }
}

export interface JwtPayload {
  sub: number;
  email: string;
  role: 'citizen' | 'staff' | 'admin';
  name: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(padded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

export function signJwt(user: { id: number; email: string; role: 'citizen' | 'staff' | 'admin'; full_name: string }): string {
  const expireMinutes = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 120);
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    sub: user.id,
    email: user.email,
    role: user.role,
    name: user.full_name,
    iat: now,
    exp: now + expireMinutes * 60,
  }));
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', getJwtSecret()).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

export function verifyJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getJwtSecret()).update(`${header}.${payload}`).digest()
    );
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payload)) as JwtPayload;
    if (decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: 'citizen' | 'staff' | 'admin';
    full_name: string;
    preferred_language: string;
  };
}

export function authenticateOptional(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifyJwt(token);
    if (payload) {
      const db = getDb();
      const user = db.prepare(
        'SELECT id, email, role, full_name, preferred_language, is_active FROM users WHERE id = ?'
      ).get(payload.sub) as {
        id: number;
        email: string;
        role: 'citizen' | 'staff' | 'admin';
        full_name: string;
        preferred_language: string;
        is_active: number;
      } | undefined;
      if (user && user.is_active === 1) {
        req.user = {
          id: user.id,
          email: user.email,
          role: user.role,
          full_name: user.full_name,
          preferred_language: user.preferred_language,
        };
      }
    }
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  authenticateOptional(req, res, () => {
    if (!req.user) {
      res.status(401).json({ detail: 'Authentication required. Please sign in.' });
      return;
    }
    next();
  });
}

export function requireRole(...roles: Array<'citizen' | 'staff' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    requireAuth(req, res, () => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ detail: 'Insufficient permissions for this action.' });
        return;
      }
      next();
    });
  };
}

export function isAdminPasswordClaimed(): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return true;
  }
  const db = getDb();
  const row = db.prepare(
    "SELECT COUNT(*) as count FROM users WHERE role = 'admin' AND password_hash IS NOT NULL"
  ).get() as { count: number };
  return row.count > 0;
}
