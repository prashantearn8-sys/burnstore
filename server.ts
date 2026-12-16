import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import type { OrderStatus } from './src/types/store';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const VALID_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'awaiting_payment',
  'pending_fulfillment',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
]);

const firebaseConfigRaw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
const firebaseConfig = JSON.parse(firebaseConfigRaw) as {
  projectId: string;
  firestoreDatabaseId?: string;
};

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
  const envUrl = process.env.APP_URL;
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/$/, '');
  }
  const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host']?.toString().split(',')[0] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function requireUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified email required.' });
      return;
    }
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token.' });
  }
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

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/config/status', (_req, res) => {
    res.json({
      razorpayConfigured: isRazorpayConfigured(),
      storeMode: getStoreMode(),
      adminApiConfigured: isAdminApiConfigured(),
    });
  });

  app.post('/api/payments/create-link', requireUser, async (req: AuthenticatedRequest, res) => {
    const { orderId, orderNumber, total, customer } = req.body || {};
    if (
      typeof orderId !== 'string' ||
      typeof orderNumber !== 'string' ||
      typeof total !== 'number' ||
      total <= 0 ||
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
      if (!rzpRes.ok) {
        res.status(502).json({ error: 'Could not create Razorpay payment link. Try COD or retry.' });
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

  app.post('/api/payments/verify', requireUser, async (req: AuthenticatedRequest, res) => {
    const { linkId, expectedTotal } = req.body || {};
    if (typeof linkId !== 'string' || !linkId || typeof expectedTotal !== 'number') {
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
  app.get('/api/admin/orders', requireAdminApiToken, (req, res) => {
    const statusFilter = req.query.status?.toString();
    if (statusFilter && !VALID_ORDER_STATUSES.has(statusFilter as OrderStatus)) {
      res.status(400).json({ error: 'Invalid status filter.' });
      return;
    }
    respondFirestoreAdminUnavailable(res);
  });

  app.get('/api/admin/stats', requireAdminApiToken, (_req, res) => {
    respondFirestoreAdminUnavailable(res);
  });

  app.patch('/api/admin/orders/:id', requireAdminApiToken, (req, res) => {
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

  app.patch('/api/admin/products/:id', requireAdminApiToken, (req, res) => {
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Burnstore server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
