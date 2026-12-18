export type ProductCategory = string;

export type TeeSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL';
export type VariantSize = TeeSize | 'One size';

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  category: ProductCategory;
  color?: string;
  description: string;
  imageUrl: string;
  imageUrls?: string[];
  variants: Record<string, number>;
  qikinkSkus: Record<string, string>;
  dropLabel?: string;
  active: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreConfig {
  dropTitle: string;
  freeShippingThreshold: number;
  shippingFee: number;
  categories?: string[];
  updatedAt?: unknown;
}

export interface CustomerAddress {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  wishlist: string[];
  savedAddress?: Partial<Omit<CustomerAddress, 'email'>>;
  updatedAt?: unknown;
}

export interface CartItem {
  id: string;
  size: string;
  qty: number;
}

export interface OrderItem {
  id: string;
  name: string;
  qikinkSku: string;
  size: string;
  color?: string;
  quantity: number;
  price: number;
  imageUrl: string;
}

export type OrderStatus =
  | 'awaiting_payment'
  | 'pending_fulfillment'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'razorpay';
export type PaymentStatus = 'pending' | 'paid' | 'cod';
export type CouponDiscountType = 'percent' | 'flat';

export interface Coupon {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  requestId: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paid: boolean;
  status: OrderStatus;
  razorpayLinkId?: string;
  razorpayPayUrl?: string;
  qikinkOrderId?: string;
  trackingUrl?: string;
  customer: CustomerAddress;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServerConfigStatus {
  razorpayConfigured: boolean;
  storeMode: 'demo' | 'test' | 'live';
  adminApiConfigured: boolean;
}

export type DrawerScreen =
  | null
  | { type: 'search' }
  | { type: 'wishlist' }
  | { type: 'bag' }
  | { type: 'checkout' }
  | { type: 'success'; orderId: string; orderNumber: string; isDemo: boolean }
  | { type: 'orders' }
  | { type: 'story' }
  | { type: 'shipping' }
  | { type: 'account' }
  | { type: 'admin'; tab: 'orders' | 'catalog' | 'coupons' }
  | { type: 'menu' };
