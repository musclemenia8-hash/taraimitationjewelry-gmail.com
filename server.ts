import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase web config for ID token verification (public apiKey)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    firebaseApiKey = parsed.apiKey || '';
  } catch {
    firebaseApiKey = '';
  }
}

const ADMIN_EMAILS = new Set([
  'musclemenia8@gmail.com',
  'ranjangupta509@gmail.com',
]);

// --- Persistent Coupon Store (Server-Authoritative) ---
interface StoredCoupon {
  code: string;
  discountPercent: number;
  guestId: string;
  issuedAt: string;
  expiresAt: string;
  minOrderAmount: number;
  used: boolean;
  usedAt: string | null;
  active: boolean;
  singleUse: boolean;
}

interface GuestSpinRecord {
  guestId: string;
  spinsUsed: number;
  lastSpinAt: string;
  outcome: string;
  couponCode: string | null;
}

interface CouponConfig {
  defaultExpiryDays: number;
  minOrderAmount: number;
  allowStacking: boolean;
  maxSpinsPerGuest: number;
}

interface CouponDatabase {
  config: CouponConfig;
  coupons: StoredCoupon[];
  guestSpins: Record<string, GuestSpinRecord>;
}

const DATA_DIR = path.resolve(__dirname, 'data');
const COUPON_DB_PATH = path.resolve(DATA_DIR, 'coupons-store.json');
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const UPLOADS_DIR = path.resolve(PUBLIC_DIR, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DEFAULT_COUPON_DB: CouponDatabase = {
  config: {
    defaultExpiryDays: 14,
    minOrderAmount: 0,
    allowStacking: false,
    maxSpinsPerGuest: 1,
  },
  coupons: [],
  guestSpins: {},
};

function readCouponDb(): CouponDatabase {
  try {
    if (!fs.existsSync(COUPON_DB_PATH)) {
      fs.writeFileSync(COUPON_DB_PATH, JSON.stringify(DEFAULT_COUPON_DB, null, 2), 'utf-8');
      return structuredClone(DEFAULT_COUPON_DB);
    }
    const raw = fs.readFileSync(COUPON_DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<CouponDatabase>;
    return {
      config: { ...DEFAULT_COUPON_DB.config, ...(parsed.config || {}) },
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
      guestSpins: parsed.guestSpins && typeof parsed.guestSpins === 'object' ? parsed.guestSpins : {},
    };
  } catch {
    return structuredClone(DEFAULT_COUPON_DB);
  }
}

function writeCouponDb(dbData: CouponDatabase): void {
  const tmpPath = `${COUPON_DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbData, null, 2), 'utf-8');
  fs.renameSync(tmpPath, COUPON_DB_PATH);
}

// Conservative Spin & Win wheel segments (exact order shared with frontend)
const WHEEL_SEGMENTS = [
  { id: 'off-5', label: '5% OFF', discountPercent: 5, weight: 32 },
  { id: 'try-again', label: 'Try Again', discountPercent: 0, retry: true, weight: 18 },
  { id: 'off-7', label: '7% OFF', discountPercent: 7, weight: 24 },
  { id: 'no-discount', label: 'No Discount This Time', discountPercent: 0, retry: false, weight: 14 },
  { id: 'off-10', label: '10% OFF', discountPercent: 10, weight: 12 },
] as const;

function pickWeightedSegment(): { index: number; segment: (typeof WHEEL_SEGMENTS)[number] } {
  const totalWeight = WHEEL_SEGMENTS.reduce((sum, s) => sum + s.weight, 0);
  const rand = crypto.randomInt(0, totalWeight);
  let cumulative = 0;
  for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
    cumulative += WHEEL_SEGMENTS[i].weight;
    if (rand < cumulative) {
      return { index: i, segment: WHEEL_SEGMENTS[i] };
    }
  }
  return { index: 0, segment: WHEEL_SEGMENTS[0] };
}

function generateCouponCode(discountPercent: number): string {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TARA${discountPercent}-${suffix}`;
}

function sanitizeGuestId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(trimmed)) return null;
  return trimmed;
}

// --- Verify Firebase ID Token for Admin Routes ---
async function verifyAdminRequest(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || idToken.length > 4096 || !firebaseApiKey) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }

    const data = (await verifyRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; localId?: string }>;
    };
    const user = data.users?.[0];
    if (!user || !user.email || !user.emailVerified || !ADMIN_EMAILS.has(user.email.toLowerCase())) {
      res.status(403).json({ error: 'Owner admin privileges required.' });
      return;
    }

    next();
  } catch {
    res.status(401).json({ error: 'Unable to verify admin credentials.' });
  }
}

// --- Secure Media Upload Configuration ---
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME_EXT[file.mimetype] || '.bin';
      const safeName = `tara_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 35 * 1024 * 1024, // 35MB max for HD videos / photos
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Please upload JPG, PNG, WebP, MP4, WebM, or MOV.'));
    }
  },
});

const IMAGE_ONLY_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const smartMatchUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = IMAGE_ONLY_MIME_EXT[file.mimetype] || '.jpg';
      const safeName = `tara_match_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB per image
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_ONLY_MIME_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are supported for Smart Product Image Matching.'));
    }
  },
});

function resolvePublicImagePath(relativeUrl: unknown): string | null {
  if (typeof relativeUrl !== 'string') return null;
  const trimmed = relativeUrl.trim();
  if (!trimmed.startsWith('/assets/') && !trimmed.startsWith('/uploads/')) return null;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('\0')) return null;
  const resolved = path.resolve(PUBLIC_DIR, trimmed.slice(1));
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) return null;
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
  return resolved;
}

function getMimeTypeFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function computeFileSha256(absPath: string): string {
  const buf = fs.readFileSync(absPath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

interface CatalogProductRef {
  id: string;
  code: string;
  name: string;
  categoryName: string;
  description?: string;
  specifications?: Record<string, string | undefined>;
  studioImage?: string | null;
  realImage?: string | null;
  modelImage?: string | null;
}

function buildCatalogSha256Index(products: CatalogProductRef[]): Map<string, { productId: string; slot: string }> {
  const index = new Map<string, { productId: string; slot: string }>();
  for (const prod of products) {
    const slots: Array<[string, string | null | undefined]> = [
      ['studioImage', prod.studioImage],
      ['realImage', prod.realImage],
      ['modelImage', prod.modelImage],
    ];
    for (const [slotName, url] of slots) {
      const abs = resolvePublicImagePath(url);
      if (!abs) continue;
      try {
        const hash = computeFileSha256(abs);
        if (!index.has(hash)) {
          index.set(hash, { productId: prod.id, slot: slotName });
        }
      } catch {
        // Ignore unreadable asset
      }
    }
  }
  return index;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Serve uploaded & static media assets with guaranteed byte-range streaming (206 Partial Content) for MP4 videos
  const staticMediaOptions: Parameters<typeof express.static>[1] = {
    maxAge: '7d',
    acceptRanges: true,
    setHeaders: (res, filePath: string) => {
      if (filePath.endsWith('.mp4')) {
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'public, max-age=604800');
      } else if (filePath.endsWith('.webm')) {
        res.setHeader('Content-Type', 'video/webm');
        res.setHeader('Accept-Ranges', 'bytes');
      }
    },
  };
  app.use('/uploads', express.static(UPLOADS_DIR, staticMediaOptions));
  const publicAssetsDirEarly = path.resolve(PUBLIC_DIR, 'assets');
  if (fs.existsSync(publicAssetsDirEarly)) {
    app.use('/assets', express.static(publicAssetsDirEarly, staticMediaOptions));
  }

  // --- SEO Routes ---
  app.get('/robots.txt', (_req, res) => {
    const baseUrl = process.env.APP_URL || '';
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        baseUrl ? `Sitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml` : '',
      ]
        .filter(Boolean)
        .join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const urls = [
      '/',
      '/category/CAT-01',
      '/category/CAT-02',
      '/category/CAT-03',
      '/category/CAT-04',
      '/category/CAT-05',
      '/category/CAT-06',
      '/wishlist',
      '/cart',
      '/coupons',
      '/contact',
      '/faqs',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${origin}${u}</loc><changefreq>weekly</changefreq></url>`).join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // --- Guest & Backend Coupon APIs (Part 16 & 17) ---
  app.get('/api/coupons/guest', (req, res) => {
    const guestId = sanitizeGuestId(req.query.guestId);
    if (!guestId) {
      res.status(400).json({ error: 'Valid guestId is required.' });
      return;
    }
    const dbData = readCouponDb();
    const record = dbData.guestSpins[guestId] || null;
    const coupons = dbData.coupons.filter((c) => c.guestId === guestId);
    const canSpin = !record || record.spinsUsed < dbData.config.maxSpinsPerGuest;

    res.json({
      canSpin,
      spinsUsed: record?.spinsUsed ?? 0,
      maxSpins: dbData.config.maxSpinsPerGuest,
      config: dbData.config,
      coupons,
    });
  });

  app.post('/api/coupons/spin', (req, res) => {
    const guestId = sanitizeGuestId(req.body?.guestId);
    if (!guestId) {
      res.status(400).json({ error: 'Valid guest identifier is required.' });
      return;
    }

    const dbData = readCouponDb();
    const existingRecord = dbData.guestSpins[guestId];

    if (existingRecord && existingRecord.spinsUsed >= dbData.config.maxSpinsPerGuest) {
      res.status(429).json({
        error: 'You have already used your Spin & Win turn.',
        canSpin: false,
        coupons: dbData.coupons.filter((c) => c.guestId === guestId),
      });
      return;
    }

    const { index, segment } = pickWeightedSegment();
    const now = new Date();
    let createdCoupon: StoredCoupon | null = null;

    if (segment.discountPercent > 0) {
      const expires = new Date(now.getTime() + dbData.config.defaultExpiryDays * 24 * 60 * 60 * 1000);
      createdCoupon = {
        code: generateCouponCode(segment.discountPercent),
        discountPercent: segment.discountPercent,
        guestId,
        issuedAt: now.toISOString(),
        expiresAt: expires.toISOString(),
        minOrderAmount: dbData.config.minOrderAmount,
        used: false,
        usedAt: null,
        active: true,
        singleUse: true,
      };
      dbData.coupons.unshift(createdCoupon);
    }

    // "Try Again" does not consume the guest's final turn so they genuinely get to spin again
    const consumedTurn = !('retry' in segment && segment.retry);
    const nextSpinsUsed = (existingRecord?.spinsUsed ?? 0) + (consumedTurn ? 1 : 0);

    dbData.guestSpins[guestId] = {
      guestId,
      spinsUsed: nextSpinsUsed,
      lastSpinAt: now.toISOString(),
      outcome: segment.label,
      couponCode: createdCoupon?.code ?? existingRecord?.couponCode ?? null,
    };

    writeCouponDb(dbData);

    res.json({
      segmentIndex: index,
      label: segment.label,
      discountPercent: segment.discountPercent,
      retry: 'retry' in segment ? Boolean(segment.retry) : false,
      coupon: createdCoupon,
      canSpin: nextSpinsUsed < dbData.config.maxSpinsPerGuest,
      coupons: dbData.coupons.filter((c) => c.guestId === guestId),
    });
  });

  // Server-side authoritative subtotal, coupon validation, and discount calculation
  app.post('/api/coupons/validate', (req, res) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const items = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!rawCode || rawCode.length > 40) {
      res.status(400).json({ valid: false, error: 'Please enter a valid coupon code.' });
      return;
    }

    let subtotal = 0;
    for (const item of items) {
      const price = Number(item?.price);
      const quantity = Number(item?.quantity);
      if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        res.status(400).json({ valid: false, error: 'Invalid item pricing or quantity.' });
        return;
      }
      subtotal += price * quantity;
    }

    if (subtotal <= 0) {
      res.status(400).json({ valid: false, error: 'Add priced items before applying a coupon.' });
      return;
    }

    const dbData = readCouponDb();
    const coupon = dbData.coupons.find((c) => c.code.toUpperCase() === rawCode);

    if (!coupon) {
      res.status(404).json({ valid: false, error: 'Coupon code not found. Please check and try again.' });
      return;
    }
    if (!coupon.active) {
      res.status(400).json({ valid: false, error: 'This coupon is currently inactive.' });
      return;
    }
    if (coupon.singleUse && coupon.used) {
      res.status(400).json({ valid: false, error: 'This single-use coupon has already been redeemed.' });
      return;
    }
    if (new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ valid: false, error: 'This coupon has expired.' });
      return;
    }
    if (subtotal < coupon.minOrderAmount) {
      res.status(400).json({
        valid: false,
        error: `Minimum order value of ₹${coupon.minOrderAmount.toLocaleString('en-IN')} is required for this coupon.`,
      });
      return;
    }

    const discountAmount = Math.round((subtotal * coupon.discountPercent) / 100);
    const finalTotal = Math.max(0, subtotal - discountAmount);

    res.json({
      valid: true,
      code: coupon.code,
      discountPercent: coupon.discountPercent,
      subtotal,
      discountAmount,
      finalTotal,
      expiresAt: coupon.expiresAt,
      minOrderAmount: coupon.minOrderAmount,
    });
  });

  app.post('/api/coupons/redeem', (req, res) => {
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!rawCode) {
      res.status(400).json({ error: 'Coupon code required.' });
      return;
    }
    const dbData = readCouponDb();
    const coupon = dbData.coupons.find((c) => c.code.toUpperCase() === rawCode);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    if (coupon.singleUse && coupon.used) {
      res.status(409).json({ error: 'Coupon has already been used.' });
      return;
    }
    if (new Date(coupon.expiresAt).getTime() < Date.now()) {
      res.status(400).json({ error: 'Coupon has expired.' });
      return;
    }

    coupon.used = true;
    coupon.usedAt = new Date().toISOString();
    writeCouponDb(dbData);

    res.json({ redeemed: true, code: coupon.code });
  });

  // --- Admin-Protected Endpoints ---
  app.get('/api/admin/coupons', verifyAdminRequest, (_req, res) => {
    const dbData = readCouponDb();
    res.json({
      config: dbData.config,
      coupons: dbData.coupons,
    });
  });

  app.put('/api/admin/coupon-config', verifyAdminRequest, (req, res) => {
    const dbData = readCouponDb();
    const defaultExpiryDays = Number(req.body?.defaultExpiryDays);
    const minOrderAmount = Number(req.body?.minOrderAmount);
    const allowStacking = Boolean(req.body?.allowStacking);
    const maxSpinsPerGuest = Number(req.body?.maxSpinsPerGuest);

    if (
      !Number.isFinite(defaultExpiryDays) ||
      defaultExpiryDays < 1 ||
      defaultExpiryDays > 365 ||
      !Number.isFinite(minOrderAmount) ||
      minOrderAmount < 0 ||
      minOrderAmount > 500000 ||
      !Number.isInteger(maxSpinsPerGuest) ||
      maxSpinsPerGuest < 1 ||
      maxSpinsPerGuest > 5
    ) {
      res.status(400).json({ error: 'Invalid coupon configuration values.' });
      return;
    }

    dbData.config = {
      defaultExpiryDays,
      minOrderAmount,
      allowStacking,
      maxSpinsPerGuest,
    };
    writeCouponDb(dbData);
    res.json({ config: dbData.config });
  });

  app.post('/api/admin/coupons', verifyAdminRequest, (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const discountPercent = Number(req.body?.discountPercent);
    const minOrderAmount = Number(req.body?.minOrderAmount ?? 0);
    const expiryDays = Number(req.body?.expiryDays ?? 14);
    const singleUse = req.body?.singleUse !== false;

    if (!/^[A-Z0-9_-]{4,24}$/.test(code)) {
      res.status(400).json({ error: 'Coupon code must be 4–24 uppercase letters, digits, hyphens, or underscores.' });
      return;
    }
    if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 15) {
      res.status(400).json({ error: 'Discount percentage must be between 1% and 15% to protect store margins.' });
      return;
    }

    const dbData = readCouponDb();
    if (dbData.coupons.some((c) => c.code === code)) {
      res.status(409).json({ error: 'A coupon with this code already exists.' });
      return;
    }

    const now = new Date();
    const expires = new Date(now.getTime() + Math.max(1, Math.min(365, expiryDays)) * 86400000);
    const newCoupon: StoredCoupon = {
      code,
      discountPercent,
      guestId: 'admin_issued',
      issuedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      minOrderAmount: Math.max(0, minOrderAmount),
      used: false,
      usedAt: null,
      active: true,
      singleUse,
    };

    dbData.coupons.unshift(newCoupon);
    writeCouponDb(dbData);
    res.status(201).json({ coupon: newCoupon });
  });

  app.patch('/api/admin/coupons/:code', verifyAdminRequest, (req, res) => {
    const targetCode = String(req.params.code || '').trim().toUpperCase();
    const dbData = readCouponDb();
    const coupon = dbData.coupons.find((c) => c.code === targetCode);
    if (!coupon) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') coupon.active = req.body.active;
    if (typeof req.body?.used === 'boolean') {
      coupon.used = req.body.used;
      coupon.usedAt = req.body.used ? new Date().toISOString() : null;
    }
    if (typeof req.body?.minOrderAmount === 'number' && req.body.minOrderAmount >= 0) {
      coupon.minOrderAmount = req.body.minOrderAmount;
    }
    writeCouponDb(dbData);
    res.json({ coupon });
  });

  app.post('/api/admin/upload', verifyAdminRequest, (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file received.' });
        return;
      }
      const resolved = path.resolve(UPLOADS_DIR, req.file.filename);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }
      res.json({
        url: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        size: req.file.size,
      });
    });
  });

  // --- Smart AI Product Image Matching Endpoints (Admin Only) ---
  app.post('/api/admin/smart-match/upload', verifyAdminRequest, (req, res) => {
    smartMatchUpload.array('files', 20)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Batch upload failed.' });
        return;
      }
      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length === 0) {
        res.status(400).json({ error: 'Please select at least one jewellery image to upload.' });
        return;
      }

      let existingProducts: CatalogProductRef[] = [];
      if (typeof req.body?.existingProducts === 'string') {
        try {
          const parsed = JSON.parse(req.body.existingProducts);
          if (Array.isArray(parsed)) {
            existingProducts = parsed.slice(0, 200);
          }
        } catch {
          existingProducts = [];
        }
      }

      const catalogHashes = buildCatalogSha256Index(existingProducts);
      const batchSeenHashes = new Map<string, string>();

      const uploaded = files.map((file) => {
        const resolved = path.resolve(UPLOADS_DIR, file.filename);
        const sha256 = resolved.startsWith(UPLOADS_DIR + path.sep) ? computeFileSha256(resolved) : '';
        const catalogHit = sha256 ? catalogHashes.get(sha256) : undefined;
        const batchHitName = sha256 ? batchSeenHashes.get(sha256) : undefined;

        let isDuplicate = false;
        let duplicateOfProductId: string | null = null;
        let duplicateReason: string | null = null;

        if (catalogHit) {
          isDuplicate = true;
          duplicateOfProductId = catalogHit.productId;
          duplicateReason = `Exact match already attached to ${catalogHit.productId} (${catalogHit.slot}).`;
        } else if (batchHitName) {
          isDuplicate = true;
          duplicateReason = `Duplicate of "${batchHitName}" within this uploaded batch.`;
        } else if (sha256) {
          batchSeenHashes.set(sha256, file.originalname);
        }

        return {
          uploadId: `sm_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
          url: `/uploads/${file.filename}`,
          originalName: file.originalname.slice(0, 140),
          mimeType: file.mimetype,
          size: file.size,
          sha256,
          isDuplicate,
          duplicateOfProductId,
          duplicateReason,
        };
      });

      res.json({ uploaded });
    });
  });

  app.post('/api/admin/smart-match/analyze', verifyAdminRequest, async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in AI Studio Secrets to run AI visual matching.',
      });
      return;
    }

    const uploads = Array.isArray(req.body?.uploads) ? req.body.uploads.slice(0, 20) : [];
    const products = Array.isArray(req.body?.products)
      ? (req.body.products as CatalogProductRef[]).slice(0, 100)
      : [];

    if (uploads.length === 0) {
      res.status(400).json({ error: 'No uploaded images provided for analysis.' });
      return;
    }
    if (products.length === 0) {
      res.status(400).json({ error: 'Existing product catalogue is empty.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const validProductMap = new Map<string, CatalogProductRef>();
    for (const p of products) {
      if (typeof p?.id === 'string' && p.id.trim()) {
        validProductMap.set(p.id.trim(), p);
      }
    }

    // Build visual reference catalogue parts (staying within a clean 9MB inline budget)
    const referenceParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    const catalogProfileLines: string[] = [];
    let referenceBytesUsed = 0;
    const MAX_REF_BYTES = 9 * 1024 * 1024;

    for (const p of products) {
      const specs = p.specifications
        ? Object.entries(p.specifications)
            .filter(([, v]) => Boolean(v))
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        : '';
      catalogProfileLines.push(
        `- ${p.id} | Name: ${p.name} | Category: ${p.categoryName} | Description: ${(p.description || '').slice(0, 260)}${specs ? ` | Specs: ${specs}` : ''}`
      );

      // Prefer real product photo (typically compact JPG) or studio photo as visual anchor
      const refUrl = p.realImage || p.studioImage || p.modelImage;
      const absPath = resolvePublicImagePath(refUrl);
      if (absPath) {
        try {
          const stat = fs.statSync(absPath);
          if (referenceBytesUsed + stat.size <= MAX_REF_BYTES) {
            const buf = fs.readFileSync(absPath);
            referenceBytesUsed += buf.length;
            referenceParts.push({
              text: `[CATALOG REFERENCE ${p.id}: ${p.name} (${p.categoryName})]`,
            });
            referenceParts.push({
              inlineData: {
                mimeType: getMimeTypeFromPath(absPath),
                data: buf.toString('base64'),
              },
            });
          }
        } catch {
          // Skip unreadable reference file
        }
      }
    }

    const systemInstruction = `You are a specialist Indian jewellery visual matching engine for Tara Imitation Jewelry.
You MUST analyze the actual jewellery design in the newly uploaded photograph and compare it strictly against the existing product catalogue.
RULES:
1. Never rely on filenames or upload order. Examine actual visual structure: jewellery type (necklace, choker, rani haar, layered bridal set, kada/bangle pair), stone count & shape, pearl arrangement, kundan/polki/meenakari/temple motifs (Lakshmi, elephant, peacock, paisley, sunburst, marquise lattice), pendant silhouette, earring design, hanging drops/tassels, and metal finish.
2. Classify the newly uploaded image type strictly as:
   - "ai_generated": polished studio/mannequin/velvet-bust/clean luxury AI product presentation without a human model wearing it.
   - "real_product": authentic camera/hand/table/box/display-pad real product photograph.
   - "model_wearing": a human model wearing the jewellery piece.
3. Match ONLY if the jewellery design is substantially the same piece:
   - "high" confidence (confidenceScore 85-100): clearly the exact same jewellery design.
   - "medium" confidence (confidenceScore 60-84): strong resemblance with minor lighting/angle ambiguity; suggest matchedProductId for owner confirmation.
   - "low" confidence (confidenceScore 0-59): uncertain or does not match any existing product; set matchedProductId to null.
4. Set isVisualDuplicate = true ONLY if the uploaded image looks nearly identical (same shot/angle/background) to an already existing image of that product rather than a complementary angle/type.`;

    const results = [];

    for (const item of uploads) {
      if (item.isDuplicate) {
        const dupProd = item.duplicateOfProductId ? validProductMap.get(item.duplicateOfProductId) : null;
        results.push({
          ...item,
          detectedType: 'real_product',
          matchedProductId: item.duplicateOfProductId || null,
          matchedProductName: dupProd?.name || null,
          confidence: 'high',
          confidenceScore: 100,
          status: 'duplicate',
          reasoning: item.duplicateReason || 'Exact duplicate detected by file signature.',
          confirmed: false,
        });
        continue;
      }

      const candidateAbs = resolvePublicImagePath(item.url);
      if (!candidateAbs) {
        results.push({
          ...item,
          detectedType: 'real_product',
          matchedProductId: null,
          matchedProductName: null,
          confidence: 'low',
          confidenceScore: 0,
          status: 'unmatched',
          reasoning: 'Uploaded file could not be read from secure upload storage.',
          confirmed: false,
        });
        continue;
      }

      try {
        const candidateBuf = fs.readFileSync(candidateAbs);
        const promptParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
          {
            text: `EXISTING TARA IMITATION JEWELRY CATALOGUE (Source of Truth — ${products.length} products):\n${catalogProfileLines.join('\n')}\n\nBelow are visual reference photos for existing products:`,
          },
          ...referenceParts,
          {
            text: '[NEW UPLOADED PHOTOGRAPH TO IDENTIFY AND CLASSIFY]: Compare this jewellery carefully against the catalogue above and return structured JSON.',
          },
          {
            inlineData: {
              mimeType: getMimeTypeFromPath(candidateAbs),
              data: candidateBuf.toString('base64'),
            },
          },
        ];

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [{ role: 'user', parts: promptParts }],
          config: {
            systemInstruction,
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedType: {
                  type: Type.STRING,
                  description: 'Must be one of: ai_generated, real_product, model_wearing',
                },
                matchedProductId: {
                  type: Type.STRING,
                  nullable: true,
                  description: 'Exact existing Product ID (e.g. CAT-01-P001) or null if unmatched',
                },
                confidence: {
                  type: Type.STRING,
                  description: 'Must be one of: high, medium, low',
                },
                confidenceScore: {
                  type: Type.INTEGER,
                  description: '0 to 100 match confidence score',
                },
                isVisualDuplicate: {
                  type: Type.BOOLEAN,
                  description: 'True only if identical shot/framing to an already-attached catalogue photo',
                },
                reasoning: {
                  type: Type.STRING,
                  description: 'Concise visual explanation citing stones, pearls, pendant/motif, and metal finish',
                },
                extractedTraits: {
                  type: Type.OBJECT,
                  properties: {
                    jewelleryType: { type: Type.STRING },
                    stonesAndPearls: { type: Type.STRING },
                    metalFinish: { type: Type.STRING },
                    silhouette: { type: Type.STRING },
                  },
                },
              },
              required: ['detectedType', 'confidence', 'confidenceScore', 'reasoning'],
            },
          },
        });

        const rawText = response.text?.trim() || '{}';
        const parsed = JSON.parse(rawText) as {
          detectedType?: string;
          matchedProductId?: string | null;
          confidence?: string;
          confidenceScore?: number;
          isVisualDuplicate?: boolean;
          reasoning?: string;
          extractedTraits?: {
            jewelleryType?: string;
            stonesAndPearls?: string;
            metalFinish?: string;
            silhouette?: string;
          };
        };

        const detectedType =
          parsed.detectedType === 'ai_generated' ||
          parsed.detectedType === 'real_product' ||
          parsed.detectedType === 'model_wearing'
            ? parsed.detectedType
            : 'real_product';

        const rawId = typeof parsed.matchedProductId === 'string' ? parsed.matchedProductId.trim().toUpperCase() : null;
        const matchedProd = rawId && validProductMap.has(rawId) ? validProductMap.get(rawId)! : null;

        const score = Number.isFinite(parsed.confidenceScore)
          ? Math.max(0, Math.min(100, Math.round(Number(parsed.confidenceScore))))
          : 0;

        let confidence: 'high' | 'medium' | 'low' =
          parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
            ? parsed.confidence
            : score >= 85
              ? 'high'
              : score >= 60
                ? 'medium'
                : 'low';

        if (!matchedProd) {
          confidence = 'low';
        }

        const isVisualDup = Boolean(parsed.isVisualDuplicate && matchedProd);
        const status = isVisualDup
          ? 'duplicate'
          : !matchedProd || confidence === 'low'
            ? 'unmatched'
            : confidence === 'medium'
              ? 'pending_confirmation'
              : 'matched';

        results.push({
          ...item,
          isDuplicate: isVisualDup,
          duplicateOfProductId: isVisualDup ? matchedProd?.id || null : null,
          duplicateReason: isVisualDup
            ? `Visually identical to an existing photo on ${matchedProd?.id}.`
            : null,
          detectedType,
          matchedProductId: status === 'unmatched' ? null : matchedProd?.id || null,
          matchedProductName: status === 'unmatched' ? null : matchedProd?.name || null,
          confidence,
          confidenceScore: score,
          status,
          reasoning: (parsed.reasoning || 'Visual jewellery feature comparison completed.').slice(0, 320),
          extractedTraits: parsed.extractedTraits || {},
          confirmed: status === 'matched',
        });
      } catch (analysisErr) {
        const message =
          analysisErr instanceof Error ? analysisErr.message : 'AI visual analysis failed.';
        res.status(502).json({
          error: `AI image matching service error: ${message}`,
        });
        return;
      }
    }

    res.json({ results });
  });

  // --- Vite Dev Middleware / Production Static Serving ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const publicAssetsDir = path.resolve(__dirname, 'public', 'assets');
    if (fs.existsSync(publicAssetsDir)) {
      app.use('/assets', express.static(publicAssetsDir, { maxAge: '7d' }));
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tara Imitation Jewelry server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
