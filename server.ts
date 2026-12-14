import 'dotenv/config';
import express, { type Express } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { getDb } from './server/db.ts';
import {
  hashPassword,
  hashResetOtp,
  isAdminPasswordClaimed,
  normalizePhoneLast10,
  requireAuth,
  requireRole,
  signJwt,
  signPhoneVerificationToken,
  verifyPassword,
  verifyPhoneVerificationToken,
  verifyResetOtp,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { sendSmsOtp } from './server/sms.ts';
import {
  askGramSevaAssistant,
  checkOllamaHealth,
  chunkText,
  generateApplicationDraft,
  generateOllamaEmbedding,
  getOpenClawStatus,
  transcribeCitizenAudio,
  translateAnnouncementContent,
} from './server/ai.ts';
import { executeMcpTool, MCP_TOOLS } from './server/mcp.ts';
import { dispatchN8nWebhook } from './server/automation.ts';

function getUploadsDir(): string {
  if (process.env.GRAMSEVA_UPLOADS_DIR) {
    return path.resolve(process.env.GRAMSEVA_UPLOADS_DIR);
  }
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'gramseva-uploads');
  }
  return path.resolve(process.cwd(), 'uploads');
}

function ensureUploadsDir(): string {
  const dir = getUploadsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'text/plain',
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, ensureUploadsDir()),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: PDF, PNG, JPG, TXT (max 5MB).'));
    }
  },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || '').toLowerCase();
    if (
      mime.startsWith('audio/') ||
      mime === 'video/webm' ||
      mime === 'application/octet-stream'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported audio format. Please record audio using your microphone.'));
    }
  },
});

function nextTrackingId(): string {
  const db = getDb();
  const year = new Date().getFullYear();
  const row = db.prepare('SELECT COALESCE(MAX(id), 0) as maxId FROM applications').get() as { maxId: number };
  let seq = row.maxId + 1;
  while (db.prepare('SELECT 1 FROM applications WHERE tracking_id = ?').get(`GS-${year}-${String(seq).padStart(4, '0')}`)) {
    seq += 1;
  }
  return `GS-${year}-${String(seq).padStart(4, '0')}`;
}

function nextTicketId(): string {
  const db = getDb();
  const year = new Date().getFullYear();
  const row = db.prepare('SELECT COALESCE(MAX(id), 0) as maxId FROM grievances').get() as { maxId: number };
  let seq = row.maxId + 1;
  while (db.prepare('SELECT 1 FROM grievances WHERE ticket_id = ?').get(`GRV-${year}-${String(seq).padStart(3, '0')}`)) {
    seq += 1;
  }
  return `GRV-${year}-${String(seq).padStart(3, '0')}`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function createApp(): Express {
  const app = express();

  app.use('/api', (_req, _res, next) => {
    getDb(); // Initialize schema & demo data lazily on first API request
    next();
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Scoped CORS headers when CORS_ORIGINS is provided
  app.use((req, res, next) => {
    const allowed = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const origin = req.headers.origin;
    if (origin && allowed.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health & Environment Status
  app.get('/api/health', async (_req, res) => {
    const ollama = await checkOllamaHealth();
    const openclaw = getOpenClawStatus();
    res.json({
      status: 'ok',
      service: 'GramSeva AI',
      database: 'connected',
      ollama,
      openclaw,
      n8nConfigured: Boolean(process.env.N8N_WEBHOOK_URL?.trim()),
      geminiFallbackConfigured: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY.trim() !== '' &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ),
      adminClaimed: isAdminPasswordClaimed(),
      demoMode: process.env.DEMO_MODE !== 'false',
    });
  });

  // ==================== MODULE 1: AUTHENTICATION & PROFILE ====================
  app.post('/api/auth/register', (req, res) => {
    const {
      full_name,
      email,
      phone = '',
      password,
      phone_verification_token = '',
      preferred_language = 'en',
      village_name = 'Khairee Pannase Gram Panchayat',
      ward_number = 'Ward 1',
      house_number = '',
      address = '',
      aadhaar_last4 = '',
      occupation = '',
    } = req.body ?? {};

    if (typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ detail: 'Full name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ detail: 'Valid email address is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ detail: 'Password must be at least 8 characters.' });
      return;
    }
    const rawPhone = String(phone ?? '').trim();
    const phoneDigits = normalizePhoneLast10(rawPhone);
    if (phoneDigits.length !== 10) {
      res.status(400).json({ detail: 'Valid 10-digit mobile number is required.' });
      return;
    }
    if (!verifyPhoneVerificationToken(String(phone_verification_token), phoneDigits)) {
      res.status(400).json({
        detail:
          'कृपया आधी मोबाईल क्रमांकावर OTP पडताळणी पूर्ण करा. / Please complete real-time mobile OTP verification first.',
      });
      return;
    }

    const lang = ['en', 'mr', 'hi'].includes(preferred_language) ? preferred_language : 'en';
    const cleanEmail = email.trim().toLowerCase();
    const formattedPhone = `+91 ${phoneDigits}`;
    const db = getDb();

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }

    const activeUsers = db
      .prepare('SELECT id, phone FROM users WHERE is_active = 1 AND is_demo = 0')
      .all() as Array<{ id: number; phone: string }>;
    if (activeUsers.some((u) => normalizePhoneLast10(u.phone) === phoneDigits)) {
      res.status(409).json({ detail: 'An account with this mobile number already exists.' });
      return;
    }

    const pwHash = hashPassword(password);
    const normalizedRegName = full_name.trim().toLowerCase().replace(/\s+/g, ' ');
    const assignedRole = !isAdminPasswordClaimed() && normalizedRegName === 'shankar khode' ? 'admin' : 'citizen';

    const result = db.prepare(`
      INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, is_active, is_demo, phone_verified)
      VALUES (?, ?, ?, ?, ?, ?, 1, 0, 1)
    `).run(full_name.trim(), cleanEmail, formattedPhone, pwHash, assignedRole, lang);

    const userId = Number(result.lastInsertRowid);
    const cleanLast4 = String(aadhaar_last4 ?? '').replace(/\D/g, '').slice(0, 4);
    db.prepare(`
      INSERT INTO citizen_profiles (user_id, village_name, ward_number, house_number, address, aadhaar_last4, occupation)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      String(village_name).trim() || 'Khairee Pannase Gram Panchayat',
      String(ward_number).trim() || 'Ward 1',
      String(house_number ?? '').trim(),
      String(address ?? '').trim(),
      cleanLast4,
      String(occupation ?? '').trim()
    );

    const user = db.prepare(
      'SELECT id, full_name, email, phone, role, preferred_language, is_active, phone_verified, created_at FROM users WHERE id = ?'
    ).get(userId) as { id: number; full_name: string; email: string; role: 'citizen' | 'staff' | 'admin' };

    const token = signJwt(user);
    res.status(201).json({ access_token: token, token_type: 'bearer', user });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password, portal } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ detail: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const user = db.prepare(
      'SELECT id, full_name, email, phone, password_hash, role, preferred_language, is_active FROM users WHERE email = ?'
    ).get(email.trim().toLowerCase()) as {
      id: number;
      full_name: string;
      email: string;
      phone: string;
      password_hash: string | null;
      role: 'citizen' | 'staff' | 'admin';
      preferred_language: string;
      is_active: number;
    } | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ detail: 'Invalid email or password.' });
      return;
    }
    if (user.is_active !== 1) {
      res.status(403).json({ detail: 'Account is deactivated. Contact Gram Panchayat admin.' });
      return;
    }
    if (portal === 'admin' && user.role !== 'admin' && user.role !== 'staff') {
      res.status(403).json({
        detail:
          'हे खाते नागरिकाचे आहे. कृपया "नागरिक लॉगिन" निवडा. / This is a Citizen account. Please use Citizen Login.',
      });
      return;
    }
    if (portal === 'citizen' && user.role !== 'citizen') {
      res.status(403).json({
        detail:
          'हे प्रशासन / कर्मचारी खाते आहे. कृपया "प्रशासन लॉगिन" निवडा. / This is an Admin/Staff account. Please use Admin Login.',
      });
      return;
    }

    const token = signJwt(user);
    const { password_hash: _omitted, ...safeUser } = user;
    res.json({ access_token: token, token_type: 'bearer', user: safeUser });
  });

  // Real-Time Mobile OTP Step 1: Send 6-digit OTP to mobile number (login or registration)
  app.post('/api/auth/mobile-otp/request', async (req, res) => {
    const { phone, purpose = 'login', portal } = req.body ?? {};
    const cleanPurpose = purpose === 'register' ? 'register' : 'login';
    const digits = normalizePhoneLast10(String(phone || ''));
    if (digits.length !== 10) {
      res.status(400).json({ detail: 'कृपया वैध १० अंकी मोबाईल क्रमांक टाका (Enter a valid 10-digit mobile number).' });
      return;
    }

    const db = getDb();
    const activeUsers = db
      .prepare('SELECT id, full_name, email, phone, role, preferred_language, is_active FROM users WHERE is_active = 1 AND is_demo = 0')
      .all() as Array<{
      id: number;
      full_name: string;
      email: string;
      phone: string;
      role: 'citizen' | 'staff' | 'admin';
      preferred_language: string;
      is_active: number;
    }>;
    const matchedUser = activeUsers.find((u) => normalizePhoneLast10(u.phone) === digits);

    if (cleanPurpose === 'login' && !matchedUser) {
      res.status(404).json({
        detail:
          'या मोबाईल क्रमांकाचे नोंदणीकृत खाते आढळले नाही. कृपया आधी नोंदणी (Sign Up) करा. / No registered account found for this mobile number. Please sign up first.',
      });
      return;
    }
    if (cleanPurpose === 'login' && matchedUser && portal === 'admin' && matchedUser.role !== 'admin' && matchedUser.role !== 'staff') {
      res.status(403).json({
        detail:
          'हे खाते नागरिकाचे आहे. कृपया "नागरिक लॉगिन" निवडा. / This is a Citizen account. Please use Citizen Login.',
      });
      return;
    }
    if (cleanPurpose === 'login' && matchedUser && portal === 'citizen' && matchedUser.role !== 'citizen') {
      res.status(403).json({
        detail:
          'हे प्रशासन / कर्मचारी खाते आहे. कृपया "प्रशासन लॉगिन" निवडा. / This is an Admin/Staff account. Please use Admin Login.',
      });
      return;
    }
    if (cleanPurpose === 'register' && matchedUser) {
      res.status(409).json({
        detail: 'या मोबाईल क्रमांकावर आधीच खाते नोंदणीकृत आहे. / An account with this mobile number already exists.',
      });
      return;
    }

    db.prepare('UPDATE mobile_otp_requests SET used = 1 WHERE phone_last10 = ? AND purpose = ? AND used = 0').run(
      digits,
      cleanPurpose
    );

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashResetOtp(otp);

    db.prepare(`
      INSERT INTO mobile_otp_requests (user_id, phone_last10, purpose, otp_hash, attempts, used, expires_at)
      VALUES (?, ?, ?, ?, 0, 0, datetime('now', '+5 minutes'))
    `).run(matchedUser?.id ?? null, digits, cleanPurpose, otpHash);

    let smsResult;
    try {
      smsResult = await sendSmsOtp(digits, otp, cleanPurpose);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to dispatch SMS OTP.';
      res.status(502).json({ detail: msg });
      return;
    }

    const allowPreview = !smsResult.deliveredViaSms && process.env.SMS_GATEWAY_REQUIRED !== 'true';
    res.json({
      sent: true,
      purpose: cleanPurpose,
      maskedPhone: `******${digits.slice(-4)}`,
      expiresInSeconds: 300,
      delivery: smsResult.provider,
      deliveredViaSms: smsResult.deliveredViaSms,
      ...(allowPreview ? { preview_otp: otp } : {}),
    });
  });

  // Real-Time Mobile OTP Step 2 (Sign Up): Verify 6-digit OTP and issue signed phone_verification_token
  app.post('/api/auth/register-otp/verify', (req, res) => {
    const { phone, otp } = req.body ?? {};
    const digits = normalizePhoneLast10(String(phone || ''));
    if (digits.length !== 10) {
      res.status(400).json({ detail: 'Valid 10-digit mobile number is required.' });
      return;
    }
    const cleanOtp = String(otp ?? '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ detail: 'कृपया ६ अंकी OTP टाका (Enter the 6-digit OTP).' });
      return;
    }

    const db = getDb();
    const row = db.prepare(`
      SELECT id, otp_hash, attempts
      FROM mobile_otp_requests
      WHERE phone_last10 = ? AND purpose = 'register' AND used = 0 AND expires_at > datetime('now')
      ORDER BY id DESC LIMIT 1
    `).get(digits) as { id: number; otp_hash: string; attempts: number } | undefined;

    if (!row) {
      res.status(400).json({ detail: 'OTP मुदत संपली आहे किंवा अवैध आहे. कृपया पुन्हा OTP पाठवा. / OTP expired or invalid.' });
      return;
    }
    if (row.attempts >= 5) {
      db.prepare('UPDATE mobile_otp_requests SET used = 1 WHERE id = ?').run(row.id);
      res.status(429).json({ detail: 'Too many invalid OTP attempts. Please request a new OTP.' });
      return;
    }
    if (!verifyResetOtp(cleanOtp, row.otp_hash)) {
      db.prepare('UPDATE mobile_otp_requests SET attempts = attempts + 1 WHERE id = ?').run(row.id);
      res.status(400).json({ detail: 'चुकीचा OTP कोड. कृपया तपासा. / Incorrect OTP code.' });
      return;
    }

    const consume = db.prepare('UPDATE mobile_otp_requests SET used = 1 WHERE id = ? AND used = 0').run(row.id);
    if (consume.changes === 0) {
      res.status(400).json({ detail: 'OTP has already been used.' });
      return;
    }

    const phoneVerificationToken = signPhoneVerificationToken(digits);
    res.json({ verified: true, phone_verification_token: phoneVerificationToken });
  });

  function verifyMobileLoginWithOtp(req: express.Request, res: express.Response): void {
    const { phone, otp, portal } = req.body ?? {};
    const digits = normalizePhoneLast10(String(phone || ''));
    if (digits.length !== 10) {
      res.status(400).json({ detail: 'कृपया वैध १० अंकी मोबाईल क्रमांक टाका (Enter a valid 10-digit mobile number).' });
      return;
    }
    const cleanOtp = String(otp ?? '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({
        detail: 'लॉगिनसाठी ६ अंकी OTP पडताळणी आवश्यक आहे. / 6-digit OTP verification is required to sign in.',
      });
      return;
    }

    const db = getDb();
    const candidates = db
      .prepare('SELECT id, full_name, email, phone, role, preferred_language, is_active FROM users WHERE is_active = 1 AND is_demo = 0')
      .all() as Array<{
      id: number;
      full_name: string;
      email: string;
      phone: string;
      role: 'citizen' | 'staff' | 'admin';
      preferred_language: string;
      is_active: number;
    }>;

    const user = candidates.find((u) => normalizePhoneLast10(u.phone) === digits);
    if (!user) {
      res.status(404).json({
        detail:
          'या मोबाईल क्रमांकाचे नोंदणीकृत खाते आढळले नाही. कृपया आधी नोंदणी (Sign Up) करा. / No registered account found for this mobile number. Please sign up first.',
      });
      return;
    }
    if (portal === 'admin' && user.role !== 'admin' && user.role !== 'staff') {
      res.status(403).json({
        detail:
          'हे खाते नागरिकाचे आहे. कृपया "नागरिक लॉगिन" निवडा. / This is a Citizen account. Please use Citizen Login.',
      });
      return;
    }
    if (portal === 'citizen' && user.role !== 'citizen') {
      res.status(403).json({
        detail:
          'हे प्रशासन / कर्मचारी खाते आहे. कृपया "प्रशासन लॉगिन" निवडा. / This is an Admin/Staff account. Please use Admin Login.',
      });
      return;
    }

    const otpRow = db.prepare(`
      SELECT id, otp_hash, attempts
      FROM mobile_otp_requests
      WHERE user_id = ? AND phone_last10 = ? AND purpose = 'login' AND used = 0 AND expires_at > datetime('now')
      ORDER BY id DESC LIMIT 1
    `).get(user.id, digits) as { id: number; otp_hash: string; attempts: number } | undefined;

    if (!otpRow) {
      res.status(400).json({ detail: 'OTP मुदत संपली आहे किंवा अवैध आहे. कृपया नवीन OTP पाठवा. / OTP expired or invalid.' });
      return;
    }
    if (otpRow.attempts >= 5) {
      db.prepare('UPDATE mobile_otp_requests SET used = 1 WHERE id = ?').run(otpRow.id);
      res.status(429).json({ detail: 'Too many invalid OTP attempts. Please request a new OTP.' });
      return;
    }
    if (!verifyResetOtp(cleanOtp, otpRow.otp_hash)) {
      db.prepare('UPDATE mobile_otp_requests SET attempts = attempts + 1 WHERE id = ?').run(otpRow.id);
      res.status(400).json({ detail: 'चुकीचा OTP कोड. कृपया तपासा. / Incorrect OTP code.' });
      return;
    }

    const consume = db.prepare('UPDATE mobile_otp_requests SET used = 1 WHERE id = ? AND used = 0').run(otpRow.id);
    if (consume.changes === 0) {
      res.status(400).json({ detail: 'OTP has already been used.' });
      return;
    }

    db.prepare("UPDATE users SET phone_verified = 1, updated_at = datetime('now') WHERE id = ?").run(user.id);
    const token = signJwt(user);
    res.json({ access_token: token, token_type: 'bearer', user });
  }

  // Real-Time Mobile OTP Step 2 (Sign In)
  app.post('/api/auth/mobile-otp/verify', verifyMobileLoginWithOtp);

  // Legacy path hardened: never allows unverified mobile login without OTP
  app.post('/api/auth/mobile-login', verifyMobileLoginWithOtp);

  // Forgot Password Step 1: Verify via Email OR Mobile OTP (or both), then issue a single-use 6-digit code
  app.post('/api/auth/forgot-password/request', async (req, res) => {
    const { email = '', phone = '', method } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const phoneDigits = normalizePhoneLast10(String(phone ?? ''));

    const resolvedMethod: 'email' | 'otp' | 'both' =
      method === 'email'
        ? 'email'
        : method === 'otp'
          ? 'otp'
          : cleanEmail && phoneDigits.length === 10
            ? 'both'
            : cleanEmail
              ? 'email'
              : 'otp';

    if ((resolvedMethod === 'email' || resolvedMethod === 'both') && !isValidEmail(cleanEmail)) {
      res.status(400).json({ detail: 'Valid registered email address is required.' });
      return;
    }
    if ((resolvedMethod === 'otp' || resolvedMethod === 'both') && phoneDigits.length !== 10) {
      res.status(400).json({ detail: 'Valid 10-digit registered mobile number is required.' });
      return;
    }

    const db = getDb();
    type UserResetRow = {
      id: number;
      full_name: string;
      email: string;
      phone: string;
      is_active: number;
      is_demo: number;
    };
    let user: UserResetRow | undefined;

    if (resolvedMethod === 'email' || resolvedMethod === 'both') {
      user = db
        .prepare('SELECT id, full_name, email, phone, is_active, is_demo FROM users WHERE LOWER(email) = ?')
        .get(cleanEmail) as UserResetRow | undefined;
      if (resolvedMethod === 'both' && (!user || normalizePhoneLast10(user.phone) !== phoneDigits)) {
        user = undefined;
      }
    } else {
      const candidates = db
        .prepare('SELECT id, full_name, email, phone, is_active, is_demo FROM users WHERE is_active = 1 AND is_demo = 0')
        .all() as UserResetRow[];
      user = candidates.find((u) => normalizePhoneLast10(u.phone) === phoneDigits);
    }

    if (!user || user.is_demo === 1 || user.is_active !== 1) {
      res.status(400).json({
        detail:
          resolvedMethod === 'email'
            ? 'No active account found for this email address.'
            : resolvedMethod === 'otp'
              ? 'No active account found for this 10-digit mobile number.'
              : 'No active account matches both this email address and 10-digit mobile number.',
      });
      return;
    }

    const userPhoneDigits = normalizePhoneLast10(user.phone);
    db.prepare('UPDATE password_reset_requests SET used = 1 WHERE user_id = ? AND used = 0').run(user.id);

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashResetOtp(otp);

    db.prepare(`
      INSERT INTO password_reset_requests (user_id, email, phone_last10, otp_hash, attempts, used, expires_at)
      VALUES (?, ?, ?, ?, 0, 0, datetime('now', '+10 minutes'))
    `).run(user.id, user.email.toLowerCase(), userPhoneDigits, otpHash);

    let deliveredViaSms = false;
    let deliveryProvider = 'email';
    if (resolvedMethod === 'otp' && userPhoneDigits.length === 10) {
      try {
        const smsRes = await sendSmsOtp(userPhoneDigits, otp, 'login');
        deliveredViaSms = smsRes.deliveredViaSms;
        deliveryProvider = smsRes.provider;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to dispatch SMS OTP.';
        res.status(502).json({ detail: msg });
        return;
      }
    }

    const [localPart, domainPart] = user.email.toLowerCase().split('@');
    const maskedEmail = `${localPart.slice(0, 2)}***@${domainPart}`;
    const maskedPhone = userPhoneDigits.length === 10 ? `******${userPhoneDigits.slice(-4)}` : '';
    const maskedTarget = resolvedMethod === 'email' ? maskedEmail : resolvedMethod === 'otp' ? maskedPhone : `${maskedEmail} · ${maskedPhone}`;
    const includePreviewOtp = !deliveredViaSms && (process.env.NODE_ENV !== 'production' || process.env.DEMO_MODE !== 'false');

    res.json({
      sent: true,
      method: resolvedMethod,
      maskedTarget,
      maskedEmail,
      maskedPhone,
      delivery: deliveryProvider,
      deliveredViaSms,
      expiresInMinutes: 10,
      expiresInSeconds: 600,
      ...(includePreviewOtp ? { preview_otp: otp } : {}),
    });
  });

  // Forgot Password Step 2: Verify OTP via Email or Mobile and update password hash
  app.post('/api/auth/forgot-password/reset', (req, res) => {
    const { email = '', phone = '', method, otp, new_password } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const phoneDigits = normalizePhoneLast10(String(phone ?? ''));

    const resolvedMethod: 'email' | 'otp' | 'both' =
      method === 'email'
        ? 'email'
        : method === 'otp'
          ? 'otp'
          : cleanEmail && phoneDigits.length === 10
            ? 'both'
            : cleanEmail
              ? 'email'
              : 'otp';

    if ((resolvedMethod === 'email' || resolvedMethod === 'both') && !isValidEmail(cleanEmail)) {
      res.status(400).json({ detail: 'Valid email address is required.' });
      return;
    }
    if ((resolvedMethod === 'otp' || resolvedMethod === 'both') && phoneDigits.length !== 10) {
      res.status(400).json({ detail: 'Valid 10-digit mobile number is required.' });
      return;
    }
    const cleanOtp = String(otp ?? '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      res.status(400).json({ detail: 'Enter the 6-digit verification code.' });
      return;
    }
    if (typeof new_password !== 'string' || new_password.length < 8) {
      res.status(400).json({ detail: 'New password must be at least 8 characters.' });
      return;
    }

    const db = getDb();
    let user: { id: number; email: string; phone: string; is_active: number; is_demo: number } | undefined;
    if (resolvedMethod === 'email' || resolvedMethod === 'both') {
      user = db
        .prepare('SELECT id, email, phone, is_active, is_demo FROM users WHERE LOWER(email) = ?')
        .get(cleanEmail) as typeof user;
      if (resolvedMethod === 'both' && (!user || normalizePhoneLast10(user.phone) !== phoneDigits)) {
        user = undefined;
      }
    } else {
      const candidates = db
        .prepare('SELECT id, email, phone, is_active, is_demo FROM users WHERE is_active = 1 AND is_demo = 0')
        .all() as Array<NonNullable<typeof user>>;
      user = candidates.find((u) => normalizePhoneLast10(u.phone) === phoneDigits);
    }

    if (!user || user.is_demo === 1 || user.is_active !== 1) {
      res.status(400).json({ detail: 'Account verification details do not match.' });
      return;
    }

    const resetRow = db.prepare(`
      SELECT id, otp_hash, attempts
      FROM password_reset_requests
      WHERE user_id = ? AND used = 0 AND expires_at > datetime('now')
      ORDER BY id DESC LIMIT 1
    `).get(user.id) as { id: number; otp_hash: string; attempts: number } | undefined;

    if (!resetRow) {
      res.status(400).json({ detail: 'Verification code is expired or invalid. Please request a new code.' });
      return;
    }

    if (resetRow.attempts >= 5) {
      db.prepare('UPDATE password_reset_requests SET used = 1 WHERE id = ?').run(resetRow.id);
      res.status(429).json({ detail: 'Too many invalid verification attempts. Please request a new code.' });
      return;
    }

    if (!verifyResetOtp(cleanOtp, resetRow.otp_hash)) {
      db.prepare('UPDATE password_reset_requests SET attempts = attempts + 1 WHERE id = ?').run(resetRow.id);
      res.status(400).json({ detail: 'Incorrect verification code. Please check and try again.' });
      return;
    }

    const consume = db.prepare('UPDATE password_reset_requests SET used = 1 WHERE id = ? AND used = 0').run(resetRow.id);
    if (consume.changes === 0) {
      res.status(400).json({ detail: 'Verification code has already been used.' });
      return;
    }

    const nextHash = hashPassword(new_password);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(nextHash, user.id);

    res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  });

  // One-time Admin/Sarpanch credential claim when ADMIN_PASSCODE env is unset
  app.post('/api/auth/claim-admin', (req, res) => {
    if (isAdminPasswordClaimed()) {
      res.status(403).json({ detail: 'Admin credentials are already configured.' });
      return;
    }
    const { full_name = 'Gram Panchayat Admin', email, password } = req.body ?? {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ detail: 'Valid admin email is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ detail: 'Admin password must be at least 8 characters.' });
      return;
    }

    const db = getDb();
    const cleanEmail = email.trim().toLowerCase();
    const pwHash = hashPassword(password);
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id: number } | undefined;

    let adminId: number;
    if (existing) {
      db.prepare("UPDATE users SET password_hash = ?, role = 'admin', full_name = ?, updated_at = datetime('now') WHERE id = ?")
        .run(pwHash, String(full_name).trim(), existing.id);
      adminId = existing.id;
    } else {
      const insert = db.prepare(`
        INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, is_active, is_demo)
        VALUES (?, ?, '', ?, 'admin', 'en', 1, 0)
      `).run(String(full_name).trim(), cleanEmail, pwHash);
      adminId = Number(insert.lastInsertRowid);
      db.prepare('INSERT INTO citizen_profiles (user_id) VALUES (?)').run(adminId);
    }

    const user = db.prepare(
      'SELECT id, full_name, email, phone, role, preferred_language, is_active FROM users WHERE id = ?'
    ).get(adminId) as { id: number; full_name: string; email: string; role: 'citizen' | 'staff' | 'admin' };
    const token = signJwt(user);
    res.status(201).json({ access_token: token, token_type: 'bearer', user });
  });

  // Academic evaluation quick demo role switcher (issues JWT for [Demo Data] records; no hardcoded passwords)
  app.post('/api/auth/demo-session', (req, res) => {
    if (process.env.DEMO_MODE === 'false') {
      res.status(403).json({ detail: 'Demo mode is disabled.' });
      return;
    }
    const { role = 'citizen' } = req.body ?? {};
    if (!['citizen', 'staff', 'admin'].includes(role)) {
      res.status(400).json({ detail: 'Invalid demo role requested.' });
      return;
    }
    const db = getDb();
    const demoUser = db.prepare(
      'SELECT id, full_name, email, phone, role, preferred_language, is_active FROM users WHERE role = ? AND is_demo = 1 ORDER BY id ASC LIMIT 1'
    ).get(role) as {
      id: number;
      full_name: string;
      email: string;
      phone: string;
      role: 'citizen' | 'staff' | 'admin';
      preferred_language: string;
      is_active: number;
    } | undefined;

    if (!demoUser) {
      res.status(404).json({ detail: 'Demo account not found.' });
      return;
    }
    const token = signJwt(demoUser);
    res.json({ access_token: token, token_type: 'bearer', user: demoUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.prepare(
      'SELECT id, full_name, email, phone, role, preferred_language, is_active, is_demo, phone_verified, created_at FROM users WHERE id = ?'
    ).get(req.user!.id);
    const profile = db.prepare(
      'SELECT village_name, ward_number, house_number, address, aadhaar_last4, occupation FROM citizen_profiles WHERE user_id = ?'
    ).get(req.user!.id);
    res.json({ user, profile: profile || null });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const {
      full_name,
      phone,
      preferred_language,
      village_name,
      ward_number,
      house_number,
      address,
      aadhaar_last4,
      occupation,
    } = req.body ?? {};

    const db = getDb();
    const currentUser = db.prepare(
      'SELECT id, full_name, phone, preferred_language, phone_verified FROM users WHERE id = ?'
    ).get(req.user!.id) as {
      id: number;
      full_name: string;
      phone: string;
      preferred_language: string;
      phone_verified: number;
    };

    const lang = ['en', 'mr', 'hi'].includes(preferred_language) ? preferred_language : currentUser.preferred_language;
    const nextName =
      typeof full_name === 'string' && full_name.trim().length >= 2 ? full_name.trim() : currentUser.full_name;

    let nextPhone = currentUser.phone;
    let nextPhoneVerified = currentUser.phone_verified;
    if (phone !== undefined && String(phone).trim() !== '') {
      const digits = normalizePhoneLast10(String(phone));
      if (digits.length !== 10) {
        res.status(400).json({ detail: 'Valid 10-digit mobile number is required.' });
        return;
      }
      const otherUsers = db
        .prepare('SELECT id, phone FROM users WHERE id != ? AND is_active = 1 AND is_demo = 0')
        .all(req.user!.id) as Array<{ id: number; phone: string }>;
      if (otherUsers.some((u) => normalizePhoneLast10(u.phone) === digits)) {
        res.status(409).json({ detail: 'This mobile number is already registered with another account.' });
        return;
      }
      nextPhone = `+91 ${digits}`;
      if (normalizePhoneLast10(currentUser.phone) !== digits) {
        nextPhoneVerified = 0;
      }
    }

    db.prepare(
      "UPDATE users SET full_name = ?, phone = ?, preferred_language = ?, phone_verified = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextName, nextPhone, lang, nextPhoneVerified, req.user!.id);

    const existingProfile = db.prepare('SELECT id FROM citizen_profiles WHERE user_id = ?').get(req.user!.id);
    const cleanLast4 = String(aadhaar_last4 ?? '').replace(/\D/g, '').slice(0, 4);

    if (existingProfile) {
      db.prepare(`
        UPDATE citizen_profiles
        SET village_name = ?, ward_number = ?, house_number = ?, address = ?, aadhaar_last4 = ?, occupation = ?, updated_at = datetime('now')
        WHERE user_id = ?
      `).run(
        String(village_name ?? 'Khairee Pannase Gram Panchayat').trim() || 'Khairee Pannase Gram Panchayat',
        String(ward_number ?? 'Ward 1').trim() || 'Ward 1',
        String(house_number ?? '').trim(),
        String(address ?? '').trim(),
        cleanLast4,
        String(occupation ?? '').trim(),
        req.user!.id
      );
    } else {
      db.prepare(`
        INSERT INTO citizen_profiles (user_id, village_name, ward_number, house_number, address, aadhaar_last4, occupation)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.user!.id,
        String(village_name ?? 'Khairee Pannase Gram Panchayat').trim() || 'Khairee Pannase Gram Panchayat',
        String(ward_number ?? 'Ward 1').trim() || 'Ward 1',
        String(house_number ?? '').trim(),
        String(address ?? '').trim(),
        cleanLast4,
        String(occupation ?? '').trim()
      );
    }

    const user = db.prepare(
      'SELECT id, full_name, email, phone, role, preferred_language, is_active, is_demo, phone_verified, created_at FROM users WHERE id = ?'
    ).get(req.user!.id);
    const profile = db.prepare(
      'SELECT village_name, ward_number, house_number, address, aadhaar_last4, occupation FROM citizen_profiles WHERE user_id = ?'
    ).get(req.user!.id);
    res.json({ user, profile });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const { current_password = '', new_password } = req.body ?? {};
    if (typeof new_password !== 'string' || new_password.length < 8) {
      res.status(400).json({ detail: 'New password must be at least 8 characters.' });
      return;
    }

    const db = getDb();
    const user = db
      .prepare('SELECT id, password_hash, is_demo FROM users WHERE id = ?')
      .get(req.user!.id) as { id: number; password_hash: string | null; is_demo: number } | undefined;

    if (!user || user.is_demo === 1) {
      res.status(403).json({ detail: 'Password updates are only permitted for registered accounts.' });
      return;
    }

    if (user.password_hash && !verifyPassword(String(current_password), user.password_hash)) {
      res.status(401).json({ detail: 'Current password is incorrect.' });
      return;
    }

    const nextHash = hashPassword(new_password);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(nextHash, user.id);
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ==================== SERVICE CATEGORIES ====================
  app.get('/api/categories', requireAuth, (_req, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM application_categories WHERE is_active = 1 ORDER BY id ASC').all();
    res.json({ categories: rows });
  });

  app.post('/api/categories', requireRole('admin'), (req, res) => {
    const { slug, name_en, name_mr, name_hi, description, required_documents, processing_days = 7 } = req.body ?? {};
    if (!slug || !name_en || !description || !required_documents) {
      res.status(400).json({ detail: 'slug, name_en, description, and required_documents are required.' });
      return;
    }
    const db = getDb();
    try {
      const info = db.prepare(`
        INSERT INTO application_categories (slug, name_en, name_mr, name_hi, description, required_documents, processing_days, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        String(slug).trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        String(name_en).trim(),
        String(name_mr || name_en).trim(),
        String(name_hi || name_en).trim(),
        String(description).trim(),
        String(required_documents).trim(),
        Math.max(1, Number(processing_days) || 7)
      );
      const created = db.prepare('SELECT * FROM application_categories WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ category: created });
    } catch {
      res.status(409).json({ detail: 'Category slug already exists.' });
    }
  });

  // ==================== MODULE 2: ONLINE APPLICATION MANAGEMENT ====================
  app.post('/api/applications', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.fields([
      { name: 'attachments', maxCount: 8 },
      { name: 'attachment', maxCount: 8 },
    ])(req, res, (err) => {
      if (err) {
        res.status(400).json({ detail: err.message });
        return;
      }
      const { category_id, applicant_name, applicant_phone, ward_number = 'Ward 1', subject = '', description } = req.body ?? {};
      const catId = Number(category_id);
      if (!catId || typeof description !== 'string' || description.trim().length < 3) {
        res.status(400).json({ detail: 'Valid service category and brief description (min 3 characters) are required.' });
        return;
      }

      const db = getDb();
      const cat = db.prepare('SELECT id, name_en FROM application_categories WHERE id = ? AND is_active = 1').get(catId) as
        | { id: number; name_en: string }
        | undefined;
      if (!cat) {
        res.status(404).json({ detail: 'Selected application category not found.' });
        return;
      }

      const trackingId = nextTrackingId();
      const appName = String(applicant_name || req.user!.full_name).trim();
      const appPhone = String(applicant_phone || '').trim();
      const finalSubject = String(subject).trim().length >= 3 ? String(subject).trim() : `${cat.name_en} - ${appName}`;

      const insertRes = db.prepare(`
        INSERT INTO applications (tracking_id, citizen_id, category_id, applicant_name, applicant_phone, ward_number, subject, description, status, staff_remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', 'Received online; awaiting Gram Panchayat clerk verification.')
      `).run(
        trackingId,
        req.user!.id,
        catId,
        appName,
        appPhone,
        String(ward_number).trim() || 'Ward 1',
        finalSubject,
        description.trim()
      );

      const appId = Number(insertRes.lastInsertRowid);
      db.prepare(`
        INSERT INTO application_status_history (application_id, old_status, new_status, remarks, changed_by)
        VALUES (?, NULL, 'Submitted', 'Digital application submitted by citizen.', ?)
      `).run(appId, req.user!.id);

      const filesMap = (req.files && !Array.isArray(req.files) ? req.files : {}) as Record<string, Express.Multer.File[]>;
      const uploadedFiles: Express.Multer.File[] = [
        ...(filesMap.attachments || []),
        ...(filesMap.attachment || []),
        ...(req.file ? [req.file] : []),
      ];

      const insertDocStmt = db.prepare(`
        INSERT INTO application_documents (application_id, original_filename, stored_filename, mime_type, file_size_bytes)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const file of uploadedFiles) {
        insertDocStmt.run(appId, file.originalname, file.filename, file.mimetype, file.size);
      }

      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_tracking_id)
        VALUES (?, ?, ?, 'info', ?)
      `).run(
        req.user!.id,
        `Application Submitted: ${trackingId}`,
        `Your ${cat.name_en} request has been logged for review by Gram Panchayat staff.`,
        trackingId
      );

      const created = db.prepare(`
        SELECT a.*, c.name_en as category_name, c.name_mr as category_name_mr, c.name_hi as category_name_hi
        FROM applications a
        JOIN application_categories c ON c.id = a.category_id
        WHERE a.id = ?
      `).get(appId);

      const documents = db.prepare(
        'SELECT id, original_filename, mime_type, file_size_bytes, uploaded_at FROM application_documents WHERE application_id = ?'
      ).all(appId);

      res.status(201).json({
        application: created,
        documents,
        notice: 'This is a digital application request submitted for Gram Panchayat office review, not an automatically issued certificate.',
      });
    });
  });

  app.get('/api/applications', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const { status, category_id, q } = req.query;

    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (req.user!.role === 'citizen') {
      conditions.push('a.citizen_id = ?');
      params.push(req.user!.id);
    }
    if (typeof status === 'string' && status.trim() && status !== 'All') {
      conditions.push('a.status = ?');
      params.push(status.trim());
    }
    if (typeof category_id === 'string' && category_id.trim() && category_id !== 'All') {
      conditions.push('a.category_id = ?');
      params.push(Number(category_id));
    }
    if (typeof q === 'string' && q.trim()) {
      conditions.push('(a.tracking_id LIKE ? OR a.subject LIKE ? OR a.applicant_name LIKE ?)');
      const term = `%${q.trim()}%`;
      params.push(term, term, term);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT a.*, c.name_en as category_name, c.name_mr as category_name_mr, c.name_hi as category_name_hi,
             (SELECT COUNT(*) FROM application_documents d WHERE d.application_id = a.id) as document_count
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      ${where}
      ORDER BY a.id DESC
    `).all(...params);

    res.json({ applications: rows });
  });

  app.get('/api/applications/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const appId = Number(req.params.id);
    if (!Number.isInteger(appId) || appId <= 0) {
      res.status(400).json({ detail: 'Invalid application ID.' });
      return;
    }
    const db = getDb();
    const appRow = db.prepare(`
      SELECT a.*, c.name_en as category_name, c.name_mr as category_name_mr, c.name_hi as category_name_hi,
             c.required_documents
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      WHERE a.id = ?
    `).get(appId) as { citizen_id: number } | undefined;

    if (!appRow) {
      res.status(404).json({ detail: 'Application not found.' });
      return;
    }
    if (req.user!.role === 'citizen' && appRow.citizen_id !== req.user!.id) {
      res.status(403).json({ detail: 'Access denied to another citizen’s application.' });
      return;
    }

    const documents = db.prepare(
      'SELECT id, original_filename, mime_type, file_size_bytes, uploaded_at FROM application_documents WHERE application_id = ?'
    ).all(appId);

    const history = db.prepare(`
      SELECT h.id, h.old_status, h.new_status, h.remarks, h.changed_at, u.full_name as changed_by_name
      FROM application_status_history h
      LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.application_id = ?
      ORDER BY h.id ASC
    `).all(appId);

    res.json({ application: appRow, documents, history });
  });

  app.get('/api/applications/:id/documents/:docId', requireAuth, (req: AuthenticatedRequest, res) => {
    const appId = Number(req.params.id);
    const docId = Number(req.params.docId);
    const db = getDb();
    const doc = db.prepare(`
      SELECT d.*, a.citizen_id
      FROM application_documents d
      JOIN applications a ON a.id = d.application_id
      WHERE d.id = ? AND d.application_id = ?
    `).get(docId, appId) as { citizen_id: number; stored_filename: string; original_filename: string } | undefined;

    if (!doc) {
      res.status(404).json({ detail: 'Document not found.' });
      return;
    }
    if (req.user!.role === 'citizen' && doc.citizen_id !== req.user!.id) {
      res.status(403).json({ detail: 'Access denied.' });
      return;
    }
    const uploadsDir = getUploadsDir();
    const resolved = path.resolve(uploadsDir, doc.stored_filename);
    if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ detail: 'Stored file unavailable.' });
      return;
    }
    res.download(resolved, doc.original_filename);
  });

  app.patch('/api/applications/:id/status', requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const appId = Number(req.params.id);
    const { status, remarks = '' } = req.body ?? {};
    const validStatuses = ['Submitted', 'Under Review', 'Approved', 'Rejected', 'Completed'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ detail: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      return;
    }

    const db = getDb();
    const existing = db.prepare('SELECT * FROM applications WHERE id = ?').get(appId) as {
      id: number;
      tracking_id: string;
      citizen_id: number;
      status: string;
      subject: string;
    } | undefined;

    if (!existing) {
      res.status(404).json({ detail: 'Application not found.' });
      return;
    }

    db.prepare(`
      UPDATE applications
      SET status = ?, staff_remarks = ?, reviewed_by = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(status, String(remarks).trim(), req.user!.id, appId);

    db.prepare(`
      INSERT INTO application_status_history (application_id, old_status, new_status, remarks, changed_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(appId, existing.status, status, String(remarks).trim() || `Status updated to ${status}.`, req.user!.id);

    const notifType = status === 'Approved' || status === 'Completed' ? 'success' : status === 'Rejected' ? 'warning' : 'info';
    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type, related_tracking_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      existing.citizen_id,
      `Status Updated (${existing.tracking_id}): ${status}`,
      String(remarks).trim() || `Your application "${existing.subject}" is now ${status}.`,
      notifType,
      existing.tracking_id
    );

    const n8nResult = await dispatchN8nWebhook('application.status_changed', {
      tracking_id: existing.tracking_id,
      old_status: existing.status,
      new_status: status,
      remarks: String(remarks).trim(),
      reviewed_by: req.user!.full_name,
    });

    const updated = db.prepare(`
      SELECT a.*, c.name_en as category_name
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      WHERE a.id = ?
    `).get(appId);

    res.json({ application: updated, automation: n8nResult });
  });

  // ==================== MODULE 4: ANNOUNCEMENTS & NOTIFICATIONS ====================
  app.get('/api/announcements', requireAuth, (req, res) => {
    const db = getDb();
    const { category, include_inactive } = req.query;
    const conditions: string[] = [];
    const params: string[] = [];

    if (include_inactive !== 'true') {
      conditions.push('a.is_active = 1');
    }
    if (typeof category === 'string' && category.trim() && category !== 'All') {
      conditions.push('a.category = ?');
      params.push(category.trim());
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT a.*, u.full_name as author_name
      FROM announcements a
      LEFT JOIN users u ON u.id = a.created_by
      ${where}
      ORDER BY CASE a.priority WHEN 'Urgent' THEN 1 WHEN 'Important' THEN 2 ELSE 3 END, a.published_at DESC
    `).all(...params);
    res.json({ announcements: rows });
  });

  app.post('/api/announcements', requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const {
      title,
      content,
      title_en,
      title_mr,
      title_hi,
      content_en,
      content_mr,
      content_hi,
      category = 'Public Notice',
      priority = 'Normal',
      expires_at = null,
    } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 3 || typeof content !== 'string' || content.trim().length < 10) {
      res.status(400).json({ detail: 'Title (min 3 chars) and content (min 10 chars) are required.' });
      return;
    }
    const cleanPriority = ['Normal', 'Important', 'Urgent'].includes(priority) ? priority : 'Normal';
    const cleanCategory = String(category).trim() || 'Public Notice';
    const translated = await translateAnnouncementContent(title.trim(), content.trim(), cleanCategory);
    const db = getDb();

    const info = db.prepare(`
      INSERT INTO announcements (
        title, content, title_en, title_mr, title_hi, content_en, content_mr, content_hi,
        category, category_mr, category_hi, priority, expires_at, is_active, created_by
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      title.trim(),
      content.trim(),
      String(title_en || translated.title_en).trim(),
      String(title_mr || translated.title_mr).trim(),
      String(title_hi || translated.title_hi).trim(),
      String(content_en || translated.content_en).trim(),
      String(content_mr || translated.content_mr).trim(),
      String(content_hi || translated.content_hi).trim(),
      cleanCategory,
      translated.category_mr,
      translated.category_hi,
      cleanPriority,
      expires_at || null,
      req.user!.id
    );

    // Notify active citizens in-app when Important or Urgent
    if (cleanPriority === 'Important' || cleanPriority === 'Urgent') {
      const citizens = db.prepare("SELECT id FROM users WHERE role = 'citizen' AND is_active = 1").all() as Array<{ id: number }>;
      const insNotif = db.prepare(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES (?, ?, ?, ?)
      `);
      for (const c of citizens) {
        insNotif.run(c.id, `${cleanPriority} Notice: ${title.trim()}`, content.trim().slice(0, 180), cleanPriority === 'Urgent' ? 'warning' : 'info');
      }
    }

    const n8nResult = await dispatchN8nWebhook('announcement.published', {
      id: Number(info.lastInsertRowid),
      title: title.trim(),
      category: cleanCategory,
      priority: cleanPriority,
    });

    const created = db.prepare('SELECT * FROM announcements WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ announcement: created, automation: n8nResult });
  });

  app.put('/api/announcements/:id', requireRole('staff', 'admin'), async (req, res) => {
    const annId = Number(req.params.id);
    const { title, content, category, priority, expires_at, is_active } = req.body ?? {};
    const db = getDb();
    const existing = db.prepare('SELECT * FROM announcements WHERE id = ?').get(annId) as
      | {
          title: string;
          content: string;
          category: string;
          priority: string;
          expires_at: string | null;
          is_active: number;
        }
      | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'Announcement not found.' });
      return;
    }
    const nextTitle = String(title ?? existing.title).trim();
    const nextContent = String(content ?? existing.content).trim();
    const nextCategory = String(category ?? existing.category).trim();
    const translated = await translateAnnouncementContent(nextTitle, nextContent, nextCategory);

    db.prepare(`
      UPDATE announcements
      SET title = ?, content = ?, title_en = ?, title_mr = ?, title_hi = ?,
          content_en = ?, content_mr = ?, content_hi = ?,
          category = ?, category_mr = ?, category_hi = ?,
          priority = ?, expires_at = ?, is_active = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextTitle,
      nextContent,
      translated.title_en,
      translated.title_mr,
      translated.title_hi,
      translated.content_en,
      translated.content_mr,
      translated.content_hi,
      nextCategory,
      translated.category_mr,
      translated.category_hi,
      ['Normal', 'Important', 'Urgent'].includes(priority) ? String(priority) : existing.priority,
      expires_at !== undefined ? (expires_at ? String(expires_at) : null) : existing.expires_at,
      typeof is_active === 'boolean' ? (is_active ? 1 : 0) : existing.is_active,
      annId
    );
    const updated = db.prepare('SELECT * FROM announcements WHERE id = ?').get(annId);
    res.json({ announcement: updated });
  });

  app.delete('/api/announcements/:id', requireRole('staff', 'admin'), (req, res) => {
    const annId = Number(req.params.id);
    const db = getDb();
    const del = db.prepare('DELETE FROM announcements WHERE id = ?').run(annId);
    if (del.changes === 0) {
      res.status(404).json({ detail: 'Announcement not found.' });
      return;
    }
    res.json({ deleted: true, id: annId });
  });

  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30').all(req.user!.id);
    res.json({ notifications: rows });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const notifId = Number(req.params.id);
    const db = getDb();
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(notifId, req.user!.id);
    res.json({ ok: true });
  });

  // ==================== MODULE 5: TRACKING & GRIEVANCES ====================
  app.get('/api/tracking/:tracking_id', requireAuth, (req: AuthenticatedRequest, res) => {
    const trackingId = String(req.params.tracking_id || '').trim().toUpperCase();
    const db = getDb();
    const appRow = db.prepare(`
      SELECT a.id, a.tracking_id, a.citizen_id, a.ward_number, a.subject, a.description, a.status,
             a.staff_remarks, a.submitted_at, a.updated_at,
             c.name_en as category_name, c.name_mr as category_name_mr, c.name_hi as category_name_hi,
             c.processing_days
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      WHERE a.tracking_id = ?
    `).get(trackingId) as { id: number; citizen_id: number } | undefined;

    if (!appRow) {
      res.status(404).json({ detail: `No application found with tracking ID ${trackingId}.` });
      return;
    }

    const history = db.prepare(`
      SELECT h.id, h.old_status, h.new_status, h.remarks, h.changed_at, u.full_name as changed_by_name
      FROM application_status_history h
      LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.application_id = ?
      ORDER BY h.id ASC
    `).all(appRow.id);

    res.json({ application: appRow, history });
  });

  app.post('/api/grievances', requireAuth, (req: AuthenticatedRequest, res) => {
    const { category, subject, description, ward_number = 'Ward 1' } = req.body ?? {};
    if (!category || typeof subject !== 'string' || subject.trim().length < 2 || typeof description !== 'string' || description.trim().length < 3) {
      res.status(400).json({ detail: 'Category, subject (min 2 chars), and description (min 3 chars) are required.' });
      return;
    }
    const db = getDb();
    const ticketId = nextTicketId();
    const info = db.prepare(`
      INSERT INTO grievances (ticket_id, citizen_id, category, subject, description, ward_number, status)
      VALUES (?, ?, ?, ?, ?, ?, 'Open')
    `).run(ticketId, req.user!.id, String(category).trim(), subject.trim(), description.trim(), String(ward_number).trim());

    const created = db.prepare('SELECT * FROM grievances WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ grievance: created });
  });

  app.get('/api/grievances', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const { status } = req.query;
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (req.user!.role === 'citizen') {
      conditions.push('g.citizen_id = ?');
      params.push(req.user!.id);
    }
    if (typeof status === 'string' && status.trim() && status !== 'All') {
      conditions.push('g.status = ?');
      params.push(status.trim());
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`
      SELECT g.*, u.full_name as citizen_name, a.full_name as assigned_to_name
      FROM grievances g
      JOIN users u ON u.id = g.citizen_id
      LEFT JOIN users a ON a.id = g.assigned_to
      ${where}
      ORDER BY g.id DESC
    `).all(...params);
    res.json({ grievances: rows });
  });

  app.patch('/api/grievances/:id', requireRole('staff', 'admin'), (req: AuthenticatedRequest, res) => {
    const grvId = Number(req.params.id);
    const { status, category, resolution_remarks = '' } = req.body ?? {};
    const valid = ['Open', 'In Progress', 'Resolved', 'Closed'];
    if (status && !valid.includes(status)) {
      res.status(400).json({ detail: `Status must be one of: ${valid.join(', ')}` });
      return;
    }

    const db = getDb();
    const existing = db.prepare('SELECT * FROM grievances WHERE id = ?').get(grvId) as {
      id: number;
      ticket_id: string;
      citizen_id: number;
      status: string;
      category: string;
    } | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'Grievance not found.' });
      return;
    }

    const nextStatus = status || existing.status;
    db.prepare(`
      UPDATE grievances
      SET status = ?, category = ?, resolution_remarks = ?, assigned_to = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      nextStatus,
      category ? String(category).trim() : existing.category,
      String(resolution_remarks).trim(),
      req.user!.id,
      grvId
    );

    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES (?, ?, ?, ?)
    `).run(
      existing.citizen_id,
      `Grievance Update (${existing.ticket_id}): ${nextStatus}`,
      String(resolution_remarks).trim() || `Your grievance status is now ${nextStatus}.`,
      nextStatus === 'Resolved' ? 'success' : 'info'
    );

    const updated = db.prepare('SELECT * FROM grievances WHERE id = ?').get(grvId);
    res.json({ grievance: updated });
  });

  // ==================== MODULE 3: AI ASSISTANT & RAG KNOWLEDGE ====================
  app.post('/api/ai/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { question, language = 'en' } = req.body ?? {};
    if (typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({ detail: 'Please enter a valid question.' });
      return;
    }
    const lang = language === 'mr' || language === 'hi' ? language : 'en';
    const result = await askGramSevaAssistant({
      question: question.trim(),
      language: lang,
      userId: req.user?.id ?? null,
    });
    res.json(result);
  });

  app.post('/api/ai/generate-application', requireAuth, async (req: AuthenticatedRequest, res) => {
    const {
      application_type,
      applicant_name,
      village_name = 'Khairee Pannase Gram Panchayat',
      ward_number = 'Ward 1',
      phone = '',
      details,
      language = 'en',
    } = req.body ?? {};

    if (!application_type || !applicant_name || !details || String(details).trim().length < 5) {
      res.status(400).json({ detail: 'application_type, applicant_name, and details are required.' });
      return;
    }

    const lang = language === 'mr' || language === 'hi' ? language : 'en';
    const result = await generateApplicationDraft({
      applicationType: String(application_type).trim(),
      applicantName: String(applicant_name).trim(),
      villageName: String(village_name).trim(),
      wardNumber: String(ward_number).trim(),
      phone: String(phone).trim(),
      details: String(details).trim(),
      language: lang,
      userId: req.user?.id ?? null,
    });
    res.json(result);
  });

  app.post('/api/ai/transcribe', requireAuth, (req: AuthenticatedRequest, res) => {
    audioUpload.single('audio')(req, res, async (uploadErr) => {
      if (uploadErr) {
        res.status(400).json({ detail: uploadErr instanceof Error ? uploadErr.message : 'Invalid audio upload.' });
        return;
      }

      const body = (req.body ?? {}) as { audioBase64?: unknown; mimeType?: unknown; language?: unknown };
      const rawLang = typeof body.language === 'string' ? body.language.trim() : 'mr';
      const lang = rawLang === 'mr' || rawLang === 'hi' ? rawLang : 'en';

      let audioBase64 = '';
      let mimeType = 'audio/webm';

      if (req.file && req.file.buffer && req.file.buffer.length > 0) {
        audioBase64 = req.file.buffer.toString('base64');
        mimeType = req.file.mimetype || 'audio/webm';
      } else if (typeof body.audioBase64 === 'string' && body.audioBase64.trim().length > 0) {
        audioBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
        mimeType = typeof body.mimeType === 'string' && body.mimeType.trim() ? body.mimeType.trim() : 'audio/webm';
      }

      if (!audioBase64 || audioBase64.length < 16) {
        res.status(400).json({ detail: 'No audio recording was received. Please speak and try again.' });
        return;
      }

      try {
        const result = await transcribeCitizenAudio({ audioBase64, mimeType, language: lang });
        res.json(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Speech transcription failed.';
        const status = message.toLowerCase().includes('gemini_api_key') ? 503 : 500;
        res.status(status).json({ detail: message });
      }
    });
  });

  app.get('/api/knowledge', requireAuth, (_req, res) => {
    const db = getDb();
    const rows = db.prepare(`
      SELECT id, title, category, language, content, source_document, chunk_index, created_at
      FROM faq_knowledge
      WHERE is_active = 1
      ORDER BY id DESC
    `).all();
    res.json({ documents: rows });
  });

  app.post('/api/knowledge', requireRole('staff', 'admin'), async (req: AuthenticatedRequest, res) => {
    const { title, category = 'General', language = 'en', content, source_document = 'Manual_Upload.txt' } = req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 3 || typeof content !== 'string' || content.trim().length < 20) {
      res.status(400).json({ detail: 'Title (min 3 chars) and content (min 20 chars) are required.' });
      return;
    }
    const lang = language === 'mr' || language === 'hi' ? language : 'en';
    const chunks = chunkText(content.trim(), 550, 80);
    const db = getDb();
    const insertedIds: number[] = [];

    for (let idx = 0; idx < chunks.length; idx++) {
      const emb = await generateOllamaEmbedding(chunks[idx]);
      const info = db.prepare(`
        INSERT INTO faq_knowledge (title, category, language, content, source_document, chunk_index, embedding_json, is_active, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
      `).run(
        chunks.length > 1 ? `${title.trim()} (Part ${idx + 1})` : title.trim(),
        String(category).trim(),
        lang,
        chunks[idx],
        String(source_document).trim(),
        idx,
        emb ? JSON.stringify(emb) : null,
        req.user!.id
      );
      insertedIds.push(Number(info.lastInsertRowid));
    }

    res.status(201).json({ chunks_created: insertedIds.length, ids: insertedIds });
  });

  app.delete('/api/knowledge/:id', requireRole('staff', 'admin'), (req, res) => {
    const docId = Number(req.params.id);
    const db = getDb();
    const del = db.prepare('DELETE FROM faq_knowledge WHERE id = ?').run(docId);
    if (del.changes === 0) {
      res.status(404).json({ detail: 'Knowledge document not found.' });
      return;
    }
    res.json({ deleted: true, id: docId });
  });

  // ==================== MODULE 6: STAFF & ADMIN DASHBOARD ====================
  app.get('/api/dashboard/stats', requireRole('staff', 'admin'), (_req, res) => {
    const db = getDb();
    const totalCitizens = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'citizen'").get() as { c: number }).c;
    const totalApplications = (db.prepare('SELECT COUNT(*) as c FROM applications').get() as { c: number }).c;
    const pendingApplications = (
      db.prepare("SELECT COUNT(*) as c FROM applications WHERE status IN ('Submitted', 'Under Review')").get() as { c: number }
    ).c;
    const approvedApplications = (
      db.prepare("SELECT COUNT(*) as c FROM applications WHERE status IN ('Approved', 'Completed')").get() as { c: number }
    ).c;
    const rejectedApplications = (
      db.prepare("SELECT COUNT(*) as c FROM applications WHERE status = 'Rejected'").get() as { c: number }
    ).c;
    const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
    const registeredUsers = (
      db.prepare('SELECT COUNT(*) as c FROM users WHERE is_demo = 0 AND is_active = 1').get() as { c: number }
    ).c;
    const totalDocuments = (db.prepare('SELECT COUNT(*) as c FROM application_documents').get() as { c: number }).c;
    const totalGrievances = (db.prepare('SELECT COUNT(*) as c FROM grievances').get() as { c: number }).c;
    const openComplaints = (
      db.prepare("SELECT COUNT(*) as c FROM grievances WHERE status IN ('Open', 'In Progress')").get() as { c: number }
    ).c;
    const knowledgeCount = (db.prepare('SELECT COUNT(*) as c FROM faq_knowledge WHERE is_active = 1').get() as { c: number }).c;
    const aiQueriesCount = (db.prepare('SELECT COUNT(*) as c FROM ai_usage_logs').get() as { c: number }).c;
    const totalAnnouncements = (db.prepare('SELECT COUNT(*) as c FROM announcements WHERE is_active = 1').get() as { c: number }).c;
    const totalSchemes = (db.prepare('SELECT COUNT(*) as c FROM government_schemes WHERE is_active = 1').get() as { c: number }).c;
    const totalCategories = (db.prepare('SELECT COUNT(*) as c FROM application_categories WHERE is_active = 1').get() as { c: number }).c;

    const byStatus = db.prepare('SELECT status, COUNT(*) as count FROM applications GROUP BY status').all();
    const byCategory = db.prepare(`
      SELECT c.name_en as category, COUNT(a.id) as count
      FROM application_categories c
      LEFT JOIN applications a ON a.category_id = c.id
      GROUP BY c.id
      ORDER BY count DESC
    `).all();
    const recentApplications = db.prepare(`
      SELECT a.id, a.tracking_id, a.applicant_name, a.ward_number, a.subject, a.status, a.submitted_at,
             c.name_en as category_name
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      ORDER BY a.id DESC LIMIT 6
    `).all();
    const recentUsers = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone, u.role, u.phone_verified, u.created_at,
             COALESCE(p.ward_number, 'Ward 1') as ward_number,
             (SELECT COUNT(*) FROM applications a WHERE a.citizen_id = u.id) as application_count
      FROM users u
      LEFT JOIN citizen_profiles p ON p.user_id = u.id
      WHERE u.is_demo = 0
      ORDER BY u.id DESC LIMIT 6
    `).all();

    res.json({
      stats: {
        totalCitizens,
        totalUsers,
        registeredUsers,
        totalApplications,
        pendingApplications,
        approvedApplications,
        rejectedApplications,
        openComplaints,
        totalGrievances,
        totalDocuments,
        knowledgeCount,
        aiQueriesCount,
        totalAnnouncements,
        totalSchemes,
        totalCategories,
      },
      byStatus,
      byCategory,
      recentApplications,
      recentUsers,
    });
  });

  // Government Schemes public read + admin/staff management
  app.get('/api/schemes', (req, res) => {
    const db = getDb();
    const includeInactive = req.query.include_inactive === 'true';
    const rows = includeInactive
      ? db.prepare('SELECT * FROM government_schemes ORDER BY id DESC').all()
      : db.prepare('SELECT * FROM government_schemes WHERE is_active = 1 ORDER BY id DESC').all();
    res.json({ schemes: rows });
  });

  app.post('/api/schemes', requireRole('staff', 'admin'), (req, res) => {
    const {
      slug,
      title_en,
      title_mr = '',
      title_hi = '',
      department,
      level = 'Maharashtra State',
      category,
      benefits,
      eligibility,
      required_documents,
      how_to_apply,
    } = req.body ?? {};

    if (
      typeof title_en !== 'string' ||
      title_en.trim().length < 3 ||
      typeof department !== 'string' ||
      department.trim().length < 2 ||
      typeof category !== 'string' ||
      category.trim().length < 2 ||
      typeof benefits !== 'string' ||
      benefits.trim().length < 5 ||
      typeof eligibility !== 'string' ||
      eligibility.trim().length < 3 ||
      typeof required_documents !== 'string' ||
      required_documents.trim().length < 3 ||
      typeof how_to_apply !== 'string' ||
      how_to_apply.trim().length < 3
    ) {
      res.status(400).json({ detail: 'All scheme details (title, department, category, benefits, eligibility, documents, how to apply) are required.' });
      return;
    }

    const cleanLevel = ['Maharashtra State', 'Central Government', 'Gram Panchayat'].includes(level)
      ? level
      : 'Maharashtra State';
    const baseSlug = String(slug || title_en)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `scheme-${Date.now()}`;

    const db = getDb();
    let finalSlug = baseSlug;
    if (db.prepare('SELECT 1 FROM government_schemes WHERE slug = ?').get(finalSlug)) {
      finalSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const info = db.prepare(`
      INSERT INTO government_schemes (
        slug, title_en, title_mr, title_hi, department, level, category,
        benefits, eligibility, required_documents, how_to_apply, is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      finalSlug,
      title_en.trim(),
      String(title_mr || title_en).trim(),
      String(title_hi || title_en).trim(),
      department.trim(),
      cleanLevel,
      category.trim(),
      benefits.trim(),
      eligibility.trim(),
      required_documents.trim(),
      how_to_apply.trim()
    );

    const created = db.prepare('SELECT * FROM government_schemes WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ scheme: created });
  });

  app.delete('/api/schemes/:id', requireRole('admin'), (req, res) => {
    const schemeId = Number(req.params.id);
    const db = getDb();
    const del = db.prepare('DELETE FROM government_schemes WHERE id = ?').run(schemeId);
    if (del.changes === 0) {
      res.status(404).json({ detail: 'Scheme not found.' });
      return;
    }
    res.json({ deleted: true, id: schemeId });
  });

  app.post('/api/admin/users', requireRole('admin'), (req, res) => {
    const {
      full_name,
      email,
      phone = '',
      password,
      role = 'citizen',
      preferred_language = 'mr',
      village_name = 'Khairee Pannase Gram Panchayat',
      ward_number = 'Ward 1',
      house_number = '',
      address = '',
      aadhaar_last4 = '',
      occupation = '',
    } = req.body ?? {};

    if (typeof full_name !== 'string' || full_name.trim().length < 2) {
      res.status(400).json({ detail: 'Full name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ detail: 'Valid email address is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ detail: 'Initial password must be at least 8 characters.' });
      return;
    }
    const phoneDigits = normalizePhoneLast10(String(phone || ''));
    if (phoneDigits.length !== 10) {
      res.status(400).json({ detail: 'Valid 10-digit mobile number is required.' });
      return;
    }

    const db = getDb();
    const cleanEmail = email.trim().toLowerCase();
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail)) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }
    const activeUsers = db
      .prepare('SELECT id, phone FROM users WHERE is_active = 1 AND is_demo = 0')
      .all() as Array<{ id: number; phone: string }>;
    if (activeUsers.some((u) => normalizePhoneLast10(u.phone) === phoneDigits)) {
      res.status(409).json({ detail: 'An account with this mobile number already exists.' });
      return;
    }

    const cleanRole = ['citizen', 'staff', 'admin'].includes(role) ? role : 'citizen';
    const cleanLang = ['en', 'mr', 'hi'].includes(preferred_language) ? preferred_language : 'mr';
    const pwHash = hashPassword(password);

    const insert = db.prepare(`
      INSERT INTO users (full_name, email, phone, password_hash, role, preferred_language, is_active, is_demo, phone_verified)
      VALUES (?, ?, ?, ?, ?, ?, 1, 0, 1)
    `).run(full_name.trim(), cleanEmail, `+91 ${phoneDigits}`, pwHash, cleanRole, cleanLang);

    const userId = Number(insert.lastInsertRowid);
    const cleanLast4 = String(aadhaar_last4 ?? '').replace(/\D/g, '').slice(0, 4);
    db.prepare(`
      INSERT INTO citizen_profiles (user_id, village_name, ward_number, house_number, address, aadhaar_last4, occupation)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      String(village_name).trim() || 'Khairee Pannase Gram Panchayat',
      String(ward_number).trim() || 'Ward 1',
      String(house_number).trim(),
      String(address).trim(),
      cleanLast4,
      String(occupation).trim()
    );

    const created = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone, u.role, u.preferred_language,
             u.is_active, u.is_demo, u.phone_verified, u.created_at, u.updated_at,
             p.village_name, p.ward_number, p.house_number, p.address, p.aadhaar_last4, p.occupation
      FROM users u
      LEFT JOIN citizen_profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `).get(userId);
    res.status(201).json({ user: created });
  });

  app.get('/api/admin/users', requireRole('admin'), (_req, res) => {
    const db = getDb();
    const users = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone, u.role, u.preferred_language,
             u.is_active, u.is_demo, u.phone_verified, u.created_at, u.updated_at,
             COALESCE(p.village_name, 'Khairee Pannase Gram Panchayat') as village_name,
             COALESCE(p.ward_number, 'Ward 1') as ward_number,
             COALESCE(p.house_number, '') as house_number,
             COALESCE(p.address, '') as address,
             COALESCE(p.aadhaar_last4, '') as aadhaar_last4,
             COALESCE(p.occupation, '') as occupation,
             (SELECT COUNT(*) FROM applications a WHERE a.citizen_id = u.id) as application_count,
             (SELECT COUNT(*) FROM applications a WHERE a.citizen_id = u.id AND a.status IN ('Submitted', 'Under Review')) as pending_application_count,
             (SELECT COUNT(*) FROM grievances g WHERE g.citizen_id = u.id) as grievance_count,
             (SELECT COUNT(*) FROM application_documents d JOIN applications a ON a.id = d.application_id WHERE a.citizen_id = u.id) as document_count
      FROM users u
      LEFT JOIN citizen_profiles p ON p.user_id = u.id
      ORDER BY u.is_demo ASC, CASE u.role WHEN 'admin' THEN 0 WHEN 'staff' THEN 1 ELSE 2 END, u.id DESC
    `).all();
    res.json({ users });
  });

  app.get('/api/admin/users/:id/details', requireRole('admin'), (req, res) => {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({ detail: 'Invalid user ID.' });
      return;
    }

    const db = getDb();
    const user = db.prepare(`
      SELECT id, full_name, email, phone, role, preferred_language, is_active, is_demo, phone_verified, created_at, updated_at
      FROM users WHERE id = ?
    `).get(userId);
    if (!user) {
      res.status(404).json({ detail: 'User not found.' });
      return;
    }

    const profile = db.prepare(`
      SELECT village_name, ward_number, house_number, address, aadhaar_last4, occupation, updated_at
      FROM citizen_profiles WHERE user_id = ?
    `).get(userId) || {
      village_name: 'Khairee Pannase Gram Panchayat',
      ward_number: 'Ward 1',
      house_number: '',
      address: '',
      aadhaar_last4: '',
      occupation: '',
      updated_at: null,
    };

    const appRows = db.prepare(`
      SELECT a.*, c.name_en as category_name, c.name_mr as category_name_mr, c.name_hi as category_name_hi
      FROM applications a
      JOIN application_categories c ON c.id = a.category_id
      WHERE a.citizen_id = ?
      ORDER BY a.id DESC
    `).all(userId) as Array<Record<string, unknown> & { id: number }>;

    const docStmt = db.prepare(
      'SELECT id, application_id, original_filename, mime_type, file_size_bytes, uploaded_at FROM application_documents WHERE application_id = ? ORDER BY id ASC'
    );
    const applications = appRows.map((a) => {
      const documents = docStmt.all(a.id);
      return { ...a, document_count: documents.length, documents };
    });

    const grievances = db.prepare(`
      SELECT g.*, u.full_name as assigned_to_name
      FROM grievances g
      LEFT JOIN users u ON u.id = g.assigned_to
      WHERE g.citizen_id = ?
      ORDER BY g.id DESC
    `).all(userId);

    const notifications = db.prepare(`
      SELECT id, title, message, type, related_tracking_id, is_read, created_at
      FROM notifications WHERE user_id = ?
      ORDER BY id DESC LIMIT 20
    `).all(userId);

    res.json({ user, profile, applications, grievances, notifications });
  });

  function updateAdminUserHandler(req: AuthenticatedRequest, res: express.Response) {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      res.status(400).json({ detail: 'Invalid user ID.' });
      return;
    }

    const {
      role,
      is_active,
      full_name,
      phone,
      preferred_language,
      village_name,
      ward_number,
      house_number,
      address,
      aadhaar_last4,
      occupation,
    } = req.body ?? {};

    if (userId === req.user!.id && is_active === false) {
      res.status(400).json({ detail: 'Cannot deactivate your own active admin account.' });
      return;
    }
    if (userId === req.user!.id && role !== undefined && role !== 'admin') {
      res.status(400).json({ detail: 'Cannot change your own active admin role.' });
      return;
    }

    const db = getDb();
    const existing = db.prepare(
      'SELECT id, full_name, phone, role, preferred_language, is_active FROM users WHERE id = ?'
    ).get(userId) as
      | { id: number; full_name: string; phone: string; role: string; preferred_language: string; is_active: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'User not found.' });
      return;
    }

    const nextRole = ['citizen', 'staff', 'admin'].includes(role) ? role : existing.role;
    const nextActive = typeof is_active === 'boolean' ? (is_active ? 1 : 0) : existing.is_active;
    const nextName =
      typeof full_name === 'string' && full_name.trim().length >= 2 ? full_name.trim() : existing.full_name;
    const nextLang = ['en', 'mr', 'hi'].includes(preferred_language) ? preferred_language : existing.preferred_language;

    let nextPhone = existing.phone;
    if (phone !== undefined && String(phone).trim() !== '') {
      const digits = normalizePhoneLast10(String(phone));
      if (digits.length !== 10) {
        res.status(400).json({ detail: 'Valid 10-digit mobile number is required.' });
        return;
      }
      const otherUsers = db
        .prepare('SELECT id, phone FROM users WHERE id != ? AND is_active = 1 AND is_demo = 0')
        .all(userId) as Array<{ id: number; phone: string }>;
      if (otherUsers.some((u) => normalizePhoneLast10(u.phone) === digits)) {
        res.status(409).json({ detail: 'This mobile number is already registered with another account.' });
        return;
      }
      nextPhone = `+91 ${digits}`;
    }

    db.prepare(`
      UPDATE users
      SET full_name = ?, phone = ?, role = ?, preferred_language = ?, is_active = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(nextName, nextPhone, nextRole, nextLang, nextActive, userId);

    const hasProfileUpdate =
      village_name !== undefined ||
      ward_number !== undefined ||
      house_number !== undefined ||
      address !== undefined ||
      aadhaar_last4 !== undefined ||
      occupation !== undefined;

    if (hasProfileUpdate) {
      const existingProfile = db.prepare('SELECT * FROM citizen_profiles WHERE user_id = ?').get(userId) as
        | {
            village_name: string;
            ward_number: string;
            house_number: string;
            address: string;
            aadhaar_last4: string;
            occupation: string;
          }
        | undefined;

      const nextVillage =
        village_name !== undefined
          ? String(village_name).trim() || 'Khairee Pannase Gram Panchayat'
          : existingProfile?.village_name || 'Khairee Pannase Gram Panchayat';
      const nextWard =
        ward_number !== undefined
          ? String(ward_number).trim() || 'Ward 1'
          : existingProfile?.ward_number || 'Ward 1';
      const nextHouse =
        house_number !== undefined ? String(house_number).trim() : existingProfile?.house_number || '';
      const nextAddress = address !== undefined ? String(address).trim() : existingProfile?.address || '';
      const nextLast4 =
        aadhaar_last4 !== undefined
          ? String(aadhaar_last4).replace(/\D/g, '').slice(0, 4)
          : existingProfile?.aadhaar_last4 || '';
      const nextOccupation =
        occupation !== undefined ? String(occupation).trim() : existingProfile?.occupation || '';

      if (existingProfile) {
        db.prepare(`
          UPDATE citizen_profiles
          SET village_name = ?, ward_number = ?, house_number = ?, address = ?, aadhaar_last4 = ?, occupation = ?, updated_at = datetime('now')
          WHERE user_id = ?
        `).run(nextVillage, nextWard, nextHouse, nextAddress, nextLast4, nextOccupation, userId);
      } else {
        db.prepare(`
          INSERT INTO citizen_profiles (user_id, village_name, ward_number, house_number, address, aadhaar_last4, occupation)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(userId, nextVillage, nextWard, nextHouse, nextAddress, nextLast4, nextOccupation);
      }
    }

    const updated = db.prepare(`
      SELECT u.id, u.full_name, u.email, u.phone, u.role, u.preferred_language,
             u.is_active, u.is_demo, u.phone_verified, u.created_at, u.updated_at,
             COALESCE(p.village_name, 'Khairee Pannase Gram Panchayat') as village_name,
             COALESCE(p.ward_number, 'Ward 1') as ward_number,
             COALESCE(p.house_number, '') as house_number,
             COALESCE(p.address, '') as address,
             COALESCE(p.aadhaar_last4, '') as aadhaar_last4,
             COALESCE(p.occupation, '') as occupation
      FROM users u
      LEFT JOIN citizen_profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `).get(userId);
    res.json({ user: updated });
  }

  app.patch('/api/admin/users/:id', requireRole('admin'), updateAdminUserHandler);
  app.put('/api/admin/users/:id', requireRole('admin'), updateAdminUserHandler);

  app.get('/api/admin/ai-logs', requireRole('staff', 'admin'), (_req, res) => {
    const db = getDb();
    const logs = db.prepare(`
      SELECT l.id, l.ai_tool, l.model_name, l.task_performed, l.prompt_summary, l.response_summary,
             l.sources_used, l.latency_ms, l.status, l.created_at, u.full_name as user_name
      FROM ai_usage_logs l
      LEFT JOIN users u ON u.id = l.user_id
      ORDER BY l.id DESC LIMIT 50
    `).all();
    res.json({ logs });
  });

  // ==================== CONTROLLED MCP SERVER ENDPOINTS ====================
  app.get('/api/mcp/tools', requireAuth, (_req, res) => {
    res.json({ protocol: 'MCP-JSON-RPC-Adapter', tools: MCP_TOOLS });
  });

  app.post('/api/mcp/call', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { tool, arguments: toolArgs = {} } = req.body ?? {};
    if (typeof tool !== 'string' || !tool.trim()) {
      res.status(400).json({ detail: 'MCP tool name is required.' });
      return;
    }
    const role = req.user!.role;
    const result = await executeMcpTool(tool.trim(), toolArgs as Record<string, unknown>, role);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  return app;
}

export const app: Express = createApp();
export default app;

async function startServer() {
  getDb();
  ensureUploadsDir();
  const port = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = (await import(vitePkg)) as typeof import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`GramSeva AI server running on http://0.0.0.0:${port}`);
  });
}

// Start HTTP server when executed directly (skip when imported by tests or Vercel)
const isDirectExecution =
  !process.env.VERCEL &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start GramSeva AI server:', err);
    process.exit(1);
  });
}
