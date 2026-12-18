import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import type { OrderStatus } from '../src/types/store';

const currentDir =
  typeof import.meta?.url === 'string'
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

const VALID_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'awaiting_payment',
  'pending_fulfillment',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
]);

function loadFirebaseConfig(): { projectId: string; firestoreDatabaseId?: string } {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(currentDir, '../firebase-applet-config.json'),
    path.resolve(currentDir, '../../firebase-applet-config.json'),
    path.resolve(currentDir, 'firebase-applet-config.json'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const raw = fs.readFileSync(candidate, 'utf8');
      return JSON.parse(raw) as { projectId: string; firestoreDatabaseId?: string };
    }
  }
  if (process.env.FIREBASE_PROJECT_ID) {
    return { projectId: process.env.FIREBASE_PROJECT_ID };
  }
  throw new Error('Could not locate firebase-applet-config.json.');
}

const firebaseConfig = loadFirebaseConfig();

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getStoreMode(): 'demo' | 'test' | 'live' {
  const raw = (process.env.STORE_MODE || 'demo').toLowerCase();
  if (raw === 'live') return 'live';
  if (raw === 'test') return 'test';
  return 'demo';
}

function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function isAdminApiConfigured(): boolean {
  return Boolean(process.env.ADMIN_API_TOKEN && process.env.ADMIN_API_TOKEN.trim().length > 0);
}

function getSafeBaseUrl(req: Request): string {
  for (const candidate of [process.env.APP_URL, process.env.URL]) {
    if (candidate && /^https?:\/\//i.test(candidate) && !candidate.includes('MY_APP_URL')) {
      return candidate.replace(/\/$/, '');
    }
  }
  const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host']?.toString().split(',')[0] || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

async function optionalUser(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.email_verified) {
      req.authUser = decoded;
    }
  } catch {
    // Proceed as guest if token invalid
  }
  next();
}

function requireAdminApiToken(req: Request, res: Response, next: NextFunction) {
  const expectedToken = process.env.ADMIN_API_TOKEN?.trim();
  if (!expectedToken) {
    res.status(503).json({
      error: 'Admin API is disabled until ADMIN_API_TOKEN is configured in server environment variables.',
    });
    return;
  }
  const authHeader = req.headers.authorization?.toString() || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization: Bearer <ADMIN_API_TOKEN> header.' });
    return;
  }
  const providedToken = authHeader.slice(7).trim();
  if (!providedToken || !timingSafeMatch(providedToken, expectedToken)) {
    res.status(401).json({ error: 'Invalid admin API token.' });
    return;
  }
  next();
}

function isValidDocId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function respondFirestoreAdminUnavailable(res: Response) {
  res.status(503).json({
    error:
      'Server-side Firestore access is not enabled yet. Confirm whether Firebase project ownership/upgrade and service-account IAM (roles/datastore.user) are configured.',
  });
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/config/status', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=15');
    res.json({
      razorpayConfigured: isRazorpayConfigured(),
      storeMode: getStoreMode(),
      adminApiConfigured: isAdminApiConfigured(),
    });
  });

  router.post('/payments/create-link', optionalUser, async (req: AuthenticatedRequest, res) => {
    const { orderId, orderNumber, total, customer } = req.body || {};
    if (
      typeof orderId !== 'string' ||
      !isValidDocId(orderId) ||
      typeof orderNumber !== 'string' ||
      orderNumber.length < 4 ||
      orderNumber.length > 32 ||
      typeof total !== 'number' ||
      !Number.isFinite(total) ||
      total <= 0 ||
      total > 5000000 ||
      !customer?.name ||
      !customer?.phone ||
      !customer?.email
    ) {
      res.status(400).json({ error: 'Invalid payment request payload.' });
      return;
    }

    const mode = getStoreMode();
    if (!isRazorpayConfigured() || mode === 'demo') {
      res.json({
        mode: 'demo',
        verified: true,
        linkId: `demo_${orderNumber}`,
        payUrl: null,
      });
      return;
    }

    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const expectedPrefix = mode === 'live' ? 'rzp_live_' : 'rzp_test_';
    if (!keyId.startsWith(expectedPrefix)) {
      res.status(500).json({ error: `Razorpay key does not match ${mode} mode.` });
      return;
    }

    const callbackUrl = `${getSafeBaseUrl(req)}/?payment=${encodeURIComponent(orderId)}`;
    try {
      const rzpRes = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(total * 100),
          currency: 'INR',
          reference_id: orderNumber,
          description: `Burnstore order ${orderNumber}`,
          customer: {
            name: String(customer.name).slice(0, 90),
            email: String(customer.email).slice(0, 120),
            contact: `+91${String(customer.phone).replace(/\D/g, '').slice(-10)}`,
          },
          expire_by: Math.floor(Date.now() / 1000) + 1200,
          callback_url: callbackUrl,
          callback_method: 'get',
          notify: { sms: false, email: false },
        }),
      });
      if (rzpRes.status === 429) {
        res.status(429).json({ error: 'Too many payment requests. Wait a few seconds and retry.' });
        return;
      }
      if (!rzpRes.ok) {
        res.status(502).json({ error: 'Could not create Razorpay payment link. Retry in a moment.' });
        return;
      }
      const data = (await rzpRes.json()) as { id: string; short_url: string };
      res.json({
        mode,
        verified: false,
        linkId: data.id,
        payUrl: data.short_url,
      });
    } catch {
      res.status(502).json({ error: 'Razorpay service unreachable.' });
    }
  });

  router.post('/payments/verify', optionalUser, async (req: AuthenticatedRequest, res) => {
    const { linkId, expectedTotal } = req.body || {};
    if (
      typeof linkId !== 'string' ||
      !linkId ||
      typeof expectedTotal !== 'number' ||
      !Number.isFinite(expectedTotal) ||
      expectedTotal <= 0
    ) {
      res.status(400).json({ error: 'Missing payment link details.' });
      return;
    }

    if (linkId.startsWith('demo_')) {
      res.json({ verified: true, razorpayStatus: 'paid' });
      return;
    }

    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    if (!keyId || !keySecret) {
      res.status(503).json({ error: 'Razorpay credentials not configured.' });
      return;
    }

    try {
      const rzpRes = await fetch(`https://api.razorpay.com/v1/payment_links/${encodeURIComponent(linkId)}`, {
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        },
      });
      if (rzpRes.status === 429) {
        res.status(429).json({ error: 'Too many verification requests. Wait a few seconds and retry.' });
        return;
      }
      if (!rzpRes.ok) {
        res.status(502).json({ error: 'Could not verify payment link with Razorpay.' });
        return;
      }
      const link = (await rzpRes.json()) as {
        status: string;
        amount: number;
        amount_paid: number;
        currency: string;
      };
      const expectedPaise = Math.round(expectedTotal * 100);
      const verified =
        link.status === 'paid' &&
        link.amount_paid === expectedPaise &&
        link.currency === 'INR';
      res.json({ verified, razorpayStatus: link.status });
    } catch {
      res.status(502).json({ error: 'Unable to reach Razorpay verification.' });
    }
  });

  // Protected Admin REST API (Bearer ADMIN_API_TOKEN)
  router.get('/admin/orders', requireAdminApiToken, (req, res) => {
    const statusFilter = req.query.status?.toString();
    if (statusFilter && !VALID_ORDER_STATUSES.has(statusFilter as OrderStatus)) {
      res.status(400).json({ error: 'Invalid status filter.' });
      return;
    }
    respondFirestoreAdminUnavailable(res);
  });

  router.get('/admin/stats', requireAdminApiToken, (_req, res) => {
    respondFirestoreAdminUnavailable(res);
  });

  router.patch('/admin/orders/:id', requireAdminApiToken, (req, res) => {
    const { id } = req.params;
    if (!isValidDocId(id)) {
      res.status(400).json({ error: 'Invalid order id.' });
      return;
    }

    const { status, trackingUrl, qikinkOrderId } = req.body || {};
    if (status === undefined && trackingUrl === undefined && qikinkOrderId === undefined) {
      res.status(400).json({ error: 'Provide status, trackingUrl, or qikinkOrderId to update.' });
      return;
    }
    if (status !== undefined && !VALID_ORDER_STATUSES.has(status as OrderStatus)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    if (
      trackingUrl !== undefined &&
      (typeof trackingUrl !== 'string' ||
        trackingUrl.length > 300 ||
        (trackingUrl.length > 0 && !/^https?:\/\//i.test(trackingUrl)))
    ) {
      res.status(400).json({ error: 'Invalid trackingUrl.' });
      return;
    }
    if (
      qikinkOrderId !== undefined &&
      (typeof qikinkOrderId !== 'string' || qikinkOrderId.length > 80)
    ) {
      res.status(400).json({ error: 'Invalid qikinkOrderId.' });
      return;
    }

    respondFirestoreAdminUnavailable(res);
  });

  router.patch('/admin/products/:id', requireAdminApiToken, (req, res) => {
    const { id } = req.params;
    if (!isValidDocId(id)) {
      res.status(400).json({ error: 'Invalid product id.' });
      return;
    }

    const { name, price, category, color, description, dropLabel, active, variants, qikinkSkus } =
      req.body || {};
    if (
      name === undefined &&
      price === undefined &&
      category === undefined &&
      color === undefined &&
      description === undefined &&
      dropLabel === undefined &&
      active === undefined &&
      variants === undefined &&
      qikinkSkus === undefined
    ) {
      res.status(400).json({ error: 'No product fields provided to update.' });
      return;
    }
    if (price !== undefined && (typeof price !== 'number' || !Number.isFinite(price) || price <= 0)) {
      res.status(400).json({ error: 'Price must be a positive number.' });
      return;
    }
    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.length > 90)) {
      res.status(400).json({ error: 'Invalid product name.' });
      return;
    }
    if (
      category !== undefined &&
      (typeof category !== 'string' || category.trim().length < 2 || category.trim().length > 40)
    ) {
      res.status(400).json({ error: 'Invalid product category.' });
      return;
    }
    if (active !== undefined && typeof active !== 'boolean') {
      res.status(400).json({ error: 'active must be boolean.' });
      return;
    }

    respondFirestoreAdminUnavailable(res);
  });

  return router;
}
