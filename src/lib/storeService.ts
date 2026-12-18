import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  DEFAULT_STORE_CONFIG,
  calculateShipping,
} from '../data/defaultCatalog';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  CartItem,
  Coupon,
  CouponDiscountType,
  CustomerAddress,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ServerConfigStatus,
  StoreConfig,
  UserProfile,
} from '../types/store';

const GUEST_ORDERS_KEY = 'burnguestorders';

export function readGuestOrders(): Order[] {
  try {
    const raw = localStorage.getItem(GUEST_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Order[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestOrder(order: Order): Order[] {
  const existing = readGuestOrders().filter((o) => o.id !== order.id);
  const next = [order, ...existing].slice(0, 25);
  try {
    localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function updateGuestOrder(orderId: string, patch: Partial<Order>): Order[] {
  const next = readGuestOrders().map((o) => (o.id === orderId ? { ...o, ...patch } : o));
  try {
    localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

async function authFetch<T>(path: string, body?: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken().catch(() => undefined);
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(path, {
    method: body !== undefined ? 'POST' : 'GET',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const raw = await res.text();
  let data: (T & { error?: string }) | null = null;
  if (raw) {
    try {
      data = JSON.parse(raw) as T & { error?: string };
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    if (res.status === 429 || /rate exceeded|too many requests/i.test(raw)) {
      throw new Error('Too many requests right now. Please wait a few seconds and try again.');
    }
    throw new Error(data?.error || raw.trim() || 'Request failed.');
  }
  return (data ?? {}) as T;
}

let serverStatusPromise: Promise<ServerConfigStatus> | null = null;

export async function fetchServerStatus(): Promise<ServerConfigStatus> {
  if (serverStatusPromise) return serverStatusPromise;
  serverStatusPromise = fetch('/api/config/status')
    .then(async (res) => {
      if (!res.ok) {
        return {
          razorpayConfigured: false,
          storeMode: 'demo' as const,
          adminApiConfigured: false,
        };
      }
      return (await res.json()) as ServerConfigStatus;
    })
    .catch(() => ({
      razorpayConfigured: false,
      storeMode: 'demo' as const,
      adminApiConfigured: false,
    }));
  return serverStatusPromise;
}

export function subscribeProducts(
  onData: (products: Product[], fromFirestore: boolean) => void,
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData([], false);
        return;
      }
      const list = snap.docs.map((d) => ({ ...(d.data() as Product), id: d.id }));
      onData(list, true);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeStoreConfig(onData: (cfg: StoreConfig) => void): Unsubscribe {
  const path = 'storeConfig/drop';
  return onSnapshot(
    doc(db, 'storeConfig', 'drop'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_STORE_CONFIG);
        return;
      }
      onData(snap.data() as StoreConfig);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path),
  );
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path),
  );
}

export function subscribeUserOrders(
  uid: string,
  onData: (orders: Order[]) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, path),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeAllOrders(onData: (orders: Order[]) => void): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as Order), id: d.id })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function subscribeCoupons(onData: (coupons: Coupon[]) => void): Unsubscribe {
  const path = 'coupons';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as Coupon), code: d.id })));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export function calculateCouponDiscount(subtotal: number, coupon: Coupon | null): number {
  if (!coupon || !coupon.active || subtotal <= 1 || subtotal < coupon.minOrderAmount) {
    return 0;
  }
  const rawDiscount =
    coupon.discountType === 'flat'
      ? Math.round(coupon.discountValue)
      : Math.round((subtotal * coupon.discountValue) / 100);
  return Math.max(0, Math.min(subtotal - 1, rawDiscount));
}

const couponLookupCache = new Map<string, { coupon: Coupon | null; ts: number }>();

export async function lookupCoupon(rawCode: string): Promise<Coupon | null> {
  const code = normalizeCouponCode(rawCode);
  if (code.length < 2) return null;
  const cached = couponLookupCache.get(code);
  if (cached && Date.now() - cached.ts < 30_000) {
    return cached.coupon;
  }
  try {
    const snap = await getDoc(doc(db, 'coupons', code));
    const coupon = snap.exists() ? { ...(snap.data() as Coupon), code: snap.id } : null;
    couponLookupCache.set(code, { coupon, ts: Date.now() });
    return coupon;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `coupons/${code}`);
    return null;
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  localWishlist: string[],
): Promise<void> {
  const ref = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: displayName.slice(0, 90) || 'DHH Fan',
        email: email.slice(0, 120),
        wishlist: localWishlist.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserWishlist(uid: string, wishlist: string[]): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      wishlist: wishlist.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function placeOrderCheckout(params: {
  bag: CartItem[];
  products: Product[];
  catalogInFirestore: boolean;
  storeConfig: StoreConfig;
  customer: CustomerAddress;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  requestId: string;
}): Promise<{
  orderId: string;
  orderNumber: string;
  payUrl: string | null;
  isDemo: boolean;
  guestOrder?: Order;
}> {
  const user = auth.currentUser;
  if (!params.catalogInFirestore || params.bag.length === 0) {
    throw new Error('No live products in bag to check out.');
  }

  const orderId = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  const orderNumber = `BS-${orderId.slice(0, 8).toUpperCase()}`;

  const orderItems: OrderItem[] = params.bag.map((line) => {
    const prod = params.products.find((p) => p.id === line.id);
    if (!prod) throw new Error('An item in your bag is no longer available.');
    const available = prod.variants[line.size] ?? 0;
    if (available < line.qty) {
      throw new Error(`Only ${available} left for ${prod.name} (${line.size}).`);
    }
    return {
      id: prod.id,
      name: prod.name,
      qikinkSku: prod.qikinkSkus?.[line.size] || '',
      size: line.size,
      color: prod.color || '',
      quantity: line.qty,
      price: prod.price,
      imageUrl: prod.imageUrl,
    };
  });

  const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  let appliedCoupon: Coupon | null = null;
  if (params.couponCode) {
    const fetched = await lookupCoupon(params.couponCode);
    if (!fetched || !fetched.active) {
      throw new Error('This coupon code is invalid or no longer active.');
    }
    if (subtotal < fetched.minOrderAmount) {
      throw new Error(`Coupon ${fetched.code} requires a minimum order of ₹${fetched.minOrderAmount}.`);
    }
    appliedCoupon = fetched;
  }

  const discountAmount = calculateCouponDiscount(subtotal, appliedCoupon);
  const shippingFee = calculateShipping(
    subtotal,
    params.storeConfig.freeShippingThreshold,
    params.storeConfig.shippingFee,
  );
  const total = Math.max(1, subtotal - discountAmount + shippingFee);

  const initialPaymentStatus: PaymentStatus = 'pending';
  const initialStatus: OrderStatus = 'awaiting_payment';

  let payUrl: string | null = null;
  let isDemo = false;
  let preCreatedLinkId: string | undefined;
  let preCreatedPayUrl: string | undefined;

  // For guest Razorpay checkout, create the Razorpay payment link before the immutable Firestore create
  // because unauthenticated guests cannot updateDoc orders afterward.
  if (!user && params.paymentMethod === 'razorpay') {
    const linkResp = await authFetch<{
      mode: string;
      verified: boolean;
      linkId: string;
      payUrl: string | null;
    }>('/api/payments/create-link', {
      orderId,
      orderNumber,
      total,
      customer: params.customer,
    });
    preCreatedLinkId = linkResp.linkId;
    if (linkResp.mode === 'demo' && linkResp.verified) {
      isDemo = true;
    } else {
      payUrl = linkResp.payUrl;
      preCreatedPayUrl = linkResp.payUrl || '';
    }
  }

  const userId = user?.uid || 'guest';

  try {
    await runTransaction(db, async (tx) => {
      const prodSnaps = new Map<string, Product>();
      for (const item of orderItems) {
        if (!prodSnaps.has(item.id)) {
          const snap = await tx.get(doc(db, 'products', item.id));
          if (!snap.exists()) throw new Error(`${item.name} is unavailable.`);
          prodSnaps.set(item.id, { ...(snap.data() as Product), id: snap.id });
        }
      }

      for (const item of orderItems) {
        const prod = prodSnaps.get(item.id)!;
        const available = prod.variants[item.size] ?? 0;
        if (available < item.quantity) {
          throw new Error(`Only ${available} left for ${item.name} (${item.size}).`);
        }
        prod.variants = {
          ...prod.variants,
          [item.size]: available - item.quantity,
        };
      }

      for (const [prodId, prod] of prodSnaps.entries()) {
        tx.update(doc(db, 'products', prodId), {
          variants: prod.variants,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'orders', orderId), {
        orderNumber,
        userId,
        requestId: params.requestId,
        items: orderItems,
        subtotal,
        ...(appliedCoupon && discountAmount > 0
          ? { couponCode: appliedCoupon.code, discountAmount }
          : {}),
        shippingFee,
        total,
        paymentMethod: params.paymentMethod,
        paymentStatus: initialPaymentStatus,
        paid: false,
        status: initialStatus,
        ...(preCreatedLinkId ? { razorpayLinkId: preCreatedLinkId } : {}),
        ...(preCreatedPayUrl !== undefined ? { razorpayPayUrl: preCreatedPayUrl } : {}),
        customer: params.customer,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    if (user) {
      await updateDoc(doc(db, 'users', user.uid), {
        savedAddress: {
          name: params.customer.name,
          phone: params.customer.phone,
          address: params.customer.address,
          city: params.customer.city,
          state: params.customer.state,
          pincode: params.customer.pincode,
        },
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  if (user && params.paymentMethod === 'razorpay') {
    const linkResp = await authFetch<{
      mode: string;
      verified: boolean;
      linkId: string;
      payUrl: string | null;
    }>('/api/payments/create-link', {
      orderId,
      orderNumber,
      total,
      customer: params.customer,
    });

    if (linkResp.mode === 'demo' && linkResp.verified) {
      isDemo = true;
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'pending_fulfillment',
        paymentStatus: 'paid',
        paid: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      payUrl = linkResp.payUrl;
      await updateDoc(doc(db, 'orders', orderId), {
        razorpayLinkId: linkResp.linkId,
        razorpayPayUrl: linkResp.payUrl || '',
        updatedAt: serverTimestamp(),
      });
    }
  }

  let guestOrder: Order | undefined;
  if (!user) {
    guestOrder = {
      id: orderId,
      orderNumber,
      userId: 'guest',
      requestId: params.requestId,
      items: orderItems,
      subtotal,
      ...(appliedCoupon && discountAmount > 0
        ? { couponCode: appliedCoupon.code, discountAmount }
        : {}),
      shippingFee,
      total,
      paymentMethod: params.paymentMethod,
      paymentStatus: isDemo ? 'paid' : initialPaymentStatus,
      paid: isDemo,
      status: isDemo ? 'pending_fulfillment' : initialStatus,
      ...(preCreatedLinkId ? { razorpayLinkId: preCreatedLinkId } : {}),
      ...(preCreatedPayUrl ? { razorpayPayUrl: preCreatedPayUrl } : {}),
      customer: params.customer,
      createdAt: new Date().toISOString(),
    };
    saveGuestOrder(guestOrder);
  }

  return { orderId, orderNumber, payUrl, isDemo, guestOrder };
}

const verifyInflight = new Map<string, Promise<OrderStatus>>();

export async function verifyOrderPayment(order: Order): Promise<OrderStatus> {
  if (order.status !== 'awaiting_payment') return order.status;
  if (!order.razorpayLinkId) throw new Error('Payment link is missing for this order.');

  const existing = verifyInflight.get(order.id);
  if (existing) return existing;

  const task = (async (): Promise<OrderStatus> => {
    const resp = await authFetch<{ verified: boolean; razorpayStatus: string }>(
      '/api/payments/verify',
      {
        linkId: order.razorpayLinkId,
        expectedTotal: order.total,
      },
    );

  if (resp.verified) {
    if (auth.currentUser) {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'pending_fulfillment',
        paymentStatus: 'paid',
        paid: true,
        updatedAt: serverTimestamp(),
      });
    }
    if (order.userId === 'guest') {
      updateGuestOrder(order.id, {
        status: 'pending_fulfillment',
        paymentStatus: 'paid',
        paid: true,
      });
    }
    return 'pending_fulfillment';
  }

  if (resp.razorpayStatus === 'expired' || resp.razorpayStatus === 'cancelled') {
    if (auth.currentUser) {
      await cancelOrderAndRestoreStock(order);
    }
    if (order.userId === 'guest') {
      updateGuestOrder(order.id, { status: 'cancelled' });
    }
    return 'cancelled';
  }

  return 'awaiting_payment';
  })().finally(() => {
    verifyInflight.delete(order.id);
  });

  verifyInflight.set(order.id, task);
  return task;
}

export async function cancelOrderAndRestoreStock(order: Order): Promise<void> {
  const isAdminUser = auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL;
  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'orders', order.id);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('Order not found.');
      const current = orderSnap.data() as Order;
      if (current.status === 'cancelled') return;

      if (isAdminUser) {
        const prodSnaps = new Map<string, Product>();
        for (const item of current.items) {
          if (!prodSnaps.has(item.id)) {
            const snap = await tx.get(doc(db, 'products', item.id));
            if (snap.exists()) {
              prodSnaps.set(item.id, { ...(snap.data() as Product), id: snap.id });
            }
          }
        }

        for (const item of current.items) {
          const prod = prodSnaps.get(item.id);
          if (prod) {
            prod.variants = {
              ...prod.variants,
              [item.size]: (prod.variants[item.size] ?? 0) + item.quantity,
            };
          }
        }

        for (const [prodId, prod] of prodSnaps.entries()) {
          tx.update(doc(db, 'products', prodId), {
            variants: prod.variants,
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.update(orderRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function adminUpdateOrder(
  order: Order,
  updates: { status?: OrderStatus; qikinkOrderId?: string; trackingUrl?: string },
): Promise<void> {
  if (updates.status === 'cancelled') {
    await cancelOrderAndRestoreStock(order);
    return;
  }

  const nextStatus = updates.status || order.status;
  const paid = nextStatus === 'delivered' && order.paymentMethod === 'cod' ? true : order.paid;
  const paymentStatus: PaymentStatus = paid ? 'paid' : order.paymentStatus;

  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: nextStatus,
      paid,
      paymentStatus,
      ...(updates.qikinkOrderId !== undefined ? { qikinkOrderId: updates.qikinkOrderId } : {}),
      ...(updates.trackingUrl !== undefined ? { trackingUrl: updates.trackingUrl } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function adminSaveProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const ref = doc(db, 'products', product.id);
  const hasDiscount =
    typeof product.originalPrice === 'number' && product.originalPrice > product.price;
  try {
    if (isNew) {
      const { originalPrice: _ignoredOriginalPrice, ...baseProduct } = product;
      await setDoc(ref, {
        ...baseProduct,
        ...(hasDiscount ? { originalPrice: product.originalPrice } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: product.name,
        price: product.price,
        originalPrice: hasDiscount ? product.originalPrice : deleteField(),
        category: product.category,
        color: product.color || '',
        description: product.description,
        imageUrl: product.imageUrl,
        ...(product.imageUrls && product.imageUrls.length > 0
          ? { imageUrls: product.imageUrls }
          : {}),
        variants: product.variants,
        qikinkSkus: product.qikinkSkus,
        ...(product.dropLabel !== undefined ? { dropLabel: product.dropLabel } : {}),
        active: product.active,
        sortOrder: product.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export const FIRESTORE_IMG_PREFIX = 'firestore-img:';
const IMG_CACHE_STORAGE_KEY = 'burnimgcache';
const MAX_LOCAL_IMAGE_ENTRIES = 16;
const productImageCache = new Map<string, string>();
const productImageInflight = new Map<string, Promise<string>>();

function hydrateImageCache() {
  if (productImageCache.size > 0) return;
  try {
    const raw = localStorage.getItem(IMG_CACHE_STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as Array<[string, string]>;
    if (Array.isArray(entries)) {
      for (const [id, dataUrl] of entries) {
        if (typeof id === 'string' && typeof dataUrl === 'string') {
          productImageCache.set(id, dataUrl);
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistImageCacheEntry(imageId: string, dataUrl: string) {
  productImageCache.set(imageId, dataUrl);
  try {
    const entries = Array.from(productImageCache.entries()).slice(-MAX_LOCAL_IMAGE_ENTRIES);
    localStorage.setItem(IMG_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    try {
      localStorage.removeItem(IMG_CACHE_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  }
}

export function getCachedProductImage(src: string): string | null {
  if (!src) return null;
  if (!src.startsWith(FIRESTORE_IMG_PREFIX)) return src;
  hydrateImageCache();
  const imageId = src.slice(FIRESTORE_IMG_PREFIX.length);
  return productImageCache.get(imageId) ?? null;
}

export async function resolveProductImageUrl(src: string): Promise<string> {
  if (!src) return '';
  if (!src.startsWith(FIRESTORE_IMG_PREFIX)) return src;
  hydrateImageCache();
  const imageId = src.slice(FIRESTORE_IMG_PREFIX.length);
  const cached = productImageCache.get(imageId);
  if (cached) return cached;

  const existingPromise = productImageInflight.get(imageId);
  if (existingPromise) return existingPromise;

  const pending = getDoc(doc(db, 'productImages', imageId))
    .then((snap) => {
      if (!snap.exists()) return '';
      const dataUrl = (snap.data() as { dataUrl?: string }).dataUrl || '';
      if (dataUrl) persistImageCacheEntry(imageId, dataUrl);
      return dataUrl;
    })
    .catch((error) => {
      handleFirestoreError(error, OperationType.GET, `productImages/${imageId}`);
      return '';
    })
    .finally(() => {
      productImageInflight.delete(imageId);
    });

  productImageInflight.set(imageId, pending);
  return pending;
}

export async function adminUploadProductImage(dataUrl: string): Promise<string> {
  const imageId = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'productImages', imageId), {
      id: imageId,
      dataUrl,
      createdAt: serverTimestamp(),
    });
    persistImageCacheEntry(imageId, dataUrl);
    return `${FIRESTORE_IMG_PREFIX}${imageId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `productImages/${imageId}`);
    throw error;
  }
}

export async function adminDeleteProductImage(imageUrl: string): Promise<void> {
  if (!imageUrl.startsWith(FIRESTORE_IMG_PREFIX)) return;
  const imageId = imageUrl.slice(FIRESTORE_IMG_PREFIX.length);
  productImageCache.delete(imageId);
  try {
    const entries = Array.from(productImageCache.entries()).slice(-MAX_LOCAL_IMAGE_ENTRIES);
    localStorage.setItem(IMG_CACHE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage write errors
  }
  await deleteDoc(doc(db, 'productImages', imageId)).catch(() => undefined);
}

export async function adminDeleteProduct(
  productId: string,
  imageUrls?: string | string[],
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
    const list = Array.isArray(imageUrls) ? imageUrls : imageUrls ? [imageUrls] : [];
    await Promise.all(list.map((url) => adminDeleteProductImage(url)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adminSaveStoreConfig(
  config: Omit<StoreConfig, 'updatedAt'>,
): Promise<void> {
  try {
    await setDoc(doc(db, 'storeConfig', 'drop'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeConfig/drop');
  }
}

export async function adminCreateCoupon(input: {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
}): Promise<void> {
  const code = normalizeCouponCode(input.code);
  try {
    await setDoc(doc(db, 'coupons', code), {
      code,
      discountType: input.discountType,
      discountValue: input.discountValue,
      minOrderAmount: input.minOrderAmount,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `coupons/${code}`);
  }
}

export async function adminToggleCoupon(coupon: Coupon): Promise<void> {
  try {
    await updateDoc(doc(db, 'coupons', coupon.code), {
      active: !coupon.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `coupons/${coupon.code}`);
  }
}

export async function adminDeleteCoupon(code: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupons/${code}`);
  }
}
