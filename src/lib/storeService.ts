import {
  collection,
  deleteDoc,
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

async function authFetch<T>(path: string, body?: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(path, {
    method: body !== undefined ? 'POST' : 'GET',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}

export async function fetchServerStatus(): Promise<ServerConfigStatus> {
  const res = await fetch('/api/config/status');
  if (!res.ok) {
    return {
      razorpayConfigured: false,
      storeMode: 'demo',
      adminApiConfigured: false,
    };
  }
  return (await res.json()) as ServerConfigStatus;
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
  requestId: string;
}): Promise<{
  orderId: string;
  orderNumber: string;
  payUrl: string | null;
  isDemo: boolean;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to place an order.');
  if (!params.catalogInFirestore || params.bag.length === 0) {
    throw new Error('No live products in bag to check out.');
  }

  const orderId = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  const orderNumber = `BS-${orderId.slice(0, 8).toUpperCase()}`;

  const orderItems: OrderItem[] = params.bag.map((line) => {
    const prod = params.products.find((p) => p.id === line.id);
    if (!prod) throw new Error('An item in your bag is no longer available.');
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
  const shippingFee = calculateShipping(
    subtotal,
    params.storeConfig.freeShippingThreshold,
    params.storeConfig.shippingFee,
  );
  const total = subtotal + shippingFee;

  const initialPaymentStatus: PaymentStatus = params.paymentMethod === 'cod' ? 'cod' : 'pending';
  const initialStatus: OrderStatus =
    params.paymentMethod === 'cod' ? 'pending_fulfillment' : 'awaiting_payment';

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
        userId: user.uid,
        requestId: params.requestId,
        items: orderItems,
        subtotal,
        shippingFee,
        total,
        paymentMethod: params.paymentMethod,
        paymentStatus: initialPaymentStatus,
        paid: false,
        status: initialStatus,
        customer: params.customer,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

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
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  let payUrl: string | null = null;
  let isDemo = false;

  if (params.paymentMethod === 'razorpay') {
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

  return { orderId, orderNumber, payUrl, isDemo };
}

export async function verifyOrderPayment(order: Order): Promise<OrderStatus> {
  if (order.status !== 'awaiting_payment') return order.status;
  if (!order.razorpayLinkId) throw new Error('Payment link is missing for this order.');

  const resp = await authFetch<{ verified: boolean; razorpayStatus: string }>(
    '/api/payments/verify',
    {
      linkId: order.razorpayLinkId,
      expectedTotal: order.total,
    },
  );

  if (resp.verified) {
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'pending_fulfillment',
      paymentStatus: 'paid',
      paid: true,
      updatedAt: serverTimestamp(),
    });
    return 'pending_fulfillment';
  }

  if (resp.razorpayStatus === 'expired' || resp.razorpayStatus === 'cancelled') {
    await cancelOrderAndRestoreStock(order);
    return 'cancelled';
  }

  return 'awaiting_payment';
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
  try {
    if (isNew) {
      await setDoc(ref, {
        ...product,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: product.name,
        price: product.price,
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
const productImageCache = new Map<string, string>();
const productImageInflight = new Map<string, Promise<string>>();

export function getCachedProductImage(src: string): string | null {
  if (!src) return null;
  if (!src.startsWith(FIRESTORE_IMG_PREFIX)) return src;
  const imageId = src.slice(FIRESTORE_IMG_PREFIX.length);
  return productImageCache.get(imageId) ?? null;
}

export async function resolveProductImageUrl(src: string): Promise<string> {
  if (!src) return '';
  if (!src.startsWith(FIRESTORE_IMG_PREFIX)) return src;
  const imageId = src.slice(FIRESTORE_IMG_PREFIX.length);
  const cached = productImageCache.get(imageId);
  if (cached) return cached;

  const existingPromise = productImageInflight.get(imageId);
  if (existingPromise) return existingPromise;

  const pending = getDoc(doc(db, 'productImages', imageId))
    .then((snap) => {
      if (!snap.exists()) return '';
      const dataUrl = (snap.data() as { dataUrl?: string }).dataUrl || '';
      if (dataUrl) productImageCache.set(imageId, dataUrl);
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
    productImageCache.set(imageId, dataUrl);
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
