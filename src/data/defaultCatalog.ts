import type { OrderStatus, Product, StoreConfig } from '../types/store';

export const ADMIN_EMAIL = 'burnster1826@gmail.com';

export const DEFAULT_CATEGORIES: string[] = [
  'T-Shirts',
  'Notebooks',
  'Accessories',
];

export function getStoreCategories(config: StoreConfig): string[] {
  return Array.isArray(config.categories) ? config.categories : DEFAULT_CATEGORIES;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'Awaiting payment',
  pending_fulfillment: 'Pending fulfillment',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const TEE_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;

export const DEFAULT_FREE_SHIPPING_THRESHOLD = 999;
export const DEFAULT_SHIPPING_FEE = 69;

export function calculateShipping(
  subtotal: number,
  threshold = DEFAULT_FREE_SHIPPING_THRESHOLD,
  fee = DEFAULT_SHIPPING_FEE,
): number {
  if (subtotal <= 0) return 0;
  return subtotal >= threshold ? 0 : fee;
}

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  dropTitle: 'Drop 001',
  freeShippingThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
  shippingFee: DEFAULT_SHIPPING_FEE,
  categories: DEFAULT_CATEGORIES,
};

export const ATTACHED_ASSETS = {
  hero: '/assets/aistudio/hero_47667f72.webp',
  culture: '/assets/aistudio/culture_3d738e8b.webp',
  grit: '/assets/aistudio/grit_5b03bbf4.png',
};

export function getTotalStock(product: Product): number {
  return Object.values(product.variants).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function slugifyProductName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getProductSlug(product: Product, allProducts: Product[]): string {
  const base = slugifyProductName(product.name) || product.id;
  const duplicates = allProducts.filter(
    (p) => (slugifyProductName(p.name) || p.id) === base,
  );
  if (duplicates.length > 1) {
    return `${base}-${product.id.slice(-4).toLowerCase()}`;
  }
  return base;
}

export function findProductBySlugOrId(
  products: Product[],
  slugOrId: string,
): Product | undefined {
  const target = slugOrId.toLowerCase().trim();
  return (
    products.find((p) => p.id === slugOrId) ||
    products.find((p) => getProductSlug(p, products) === target) ||
    products.find((p) => slugifyProductName(p.name) === target)
  );
}
