import { useEffect, useState, type FormEvent } from 'react';
import { ORDER_STATUS_LABELS, formatINR } from '../../data/defaultCatalog';
import {
  adminCreateCoupon,
  adminDeleteCoupon,
  adminDeleteProduct,
  adminDeleteProductImage,
  adminSaveProduct,
  adminSaveStoreConfig,
  adminToggleCoupon,
  adminUpdateOrder,
  adminUploadProductImage,
  normalizeCouponCode,
  verifyOrderPayment,
} from '../../lib/storeService';
import type {
  Coupon,
  CouponDiscountType,
  Order,
  OrderStatus,
  Product,
  StoreConfig,
} from '../../types/store';
import { ProductImage } from '../ProductImage';
import { ImageGalleryEditor } from './ImageGalleryEditor';

interface AdminConsoleViewProps {
  activeTab: 'orders' | 'catalog' | 'coupons';
  onChangeTab: (tab: 'orders' | 'catalog' | 'coupons') => void;
  products: Product[];
  categories: string[];
  orders: Order[];
  coupons: Coupon[];
  storeConfig: StoreConfig;
  onNotify: (msg: string) => void;
}

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  pending_fulfillment: 'packed',
  packed: 'shipped',
  shipped: 'delivered',
};

export function AdminConsoleView({
  activeTab,
  onChangeTab,
  products,
  categories,
  orders,
  coupons,
  storeConfig,
  onNotify,
}: AdminConsoleViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [qikinkEdits, setQikinkEdits] = useState<
    Record<string, { qikinkOrderId: string; trackingUrl: string }>
  >({});

  const [newCategoryName, setNewCategoryName] = useState('');

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>(categories[0] || 'T-Shirts');
  const [sizingMode, setSizingMode] = useState<'apparel' | 'onesize'>('apparel');
  const [newPrice, setNewPrice] = useState('999');
  const [newDiscountedPrice, setNewDiscountedPrice] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newImages, setNewImages] = useState<string[]>([]);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [newSkuPrefix, setNewSkuPrefix] = useState('BS-01');
  const [newStockQty, setNewStockQty] = useState('15');

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState<string>('');
  const [discountDraft, setDiscountDraft] = useState<string>('');
  const [variantDraft, setVariantDraft] = useState<Record<string, number>>({});
  const [editImages, setEditImages] = useState<string[]>([]);

  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<CouponDiscountType>('percent');
  const [couponValue, setCouponValue] = useState('10');
  const [couponMinOrder, setCouponMinOrder] = useState('0');

  useEffect(() => {
    if (categories.length > 0 && !categories.includes(newCategory)) {
      setNewCategory(categories[0]);
    }
  }, [categories, newCategory]);

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    const cleaned = newCategoryName.trim().slice(0, 40);
    if (cleaned.length < 2) {
      onNotify('Category name must be at least 2 characters.');
      return;
    }
    if (categories.some((c) => c.toLowerCase() === cleaned.toLowerCase())) {
      onNotify(`${cleaned} already exists.`);
      return;
    }
    if (categories.length >= 20) {
      onNotify('Maximum of 20 categories reached.');
      return;
    }

    setBusyId('categories');
    try {
      const nextCategories = [...categories, cleaned];
      await adminSaveStoreConfig({
        dropTitle: storeConfig.dropTitle || 'Drop 001',
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        shippingFee: storeConfig.shippingFee,
        categories: nextCategories,
      });
      setNewCategoryName('');
      setNewCategory(cleaned);
      onNotify(`Added category "${cleaned}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add category.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCategory(categoryToRemove: string) {
    setBusyId(`del-cat-${categoryToRemove}`);
    try {
      const nextCategories = categories.filter((c) => c !== categoryToRemove);
      await adminSaveStoreConfig({
        dropTitle: storeConfig.dropTitle || 'Drop 001',
        freeShippingThreshold: storeConfig.freeShippingThreshold,
        shippingFee: storeConfig.shippingFee,
        categories: nextCategories,
      });
      onNotify(`Deleted category "${categoryToRemove}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete category.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddProduct(e: FormEvent) {
    e.preventDefault();
    const cleanedName = newName.trim().slice(0, 90);
    const regularPriceNum = Math.round(Number(newPrice));
    const hasDiscountInput = newDiscountedPrice.trim().length > 0;
    const discountedNum = hasDiscountInput ? Math.round(Number(newDiscountedPrice)) : 0;
    const qtyNum = Math.min(10000, Math.max(0, Math.floor(Number(newStockQty) || 0)));
    const chosenCategory = (newCategory.trim() || categories[0] || 'Merch').slice(0, 40);
    const cleanedDesc = (newDesc.trim() || 'Limited Desi Hip-Hop drop piece.').slice(0, 1000);
    const cleanedColor = newColor.trim().slice(0, 40);

    if (!cleanedName || !Number.isFinite(regularPriceNum) || regularPriceNum <= 0 || regularPriceNum > 1000000) {
      onNotify('Enter a valid product name and INR price (₹1 – ₹10,00,000).');
      return;
    }
    if (hasDiscountInput && (!Number.isFinite(discountedNum) || discountedNum <= 0 || discountedNum >= regularPriceNum)) {
      onNotify('Discounted price must be at least ₹1 and less than the regular price.');
      return;
    }
    if (newImages.length === 0) {
      onNotify('Upload at least 1 product image from your device storage.');
      return;
    }

    const id = `p_${Date.now().toString(36)}`;
    const variants: Record<string, number> =
      sizingMode === 'apparel'
        ? { S: qtyNum, M: qtyNum, L: qtyNum, XL: qtyNum, XXL: qtyNum }
        : { 'One size': qtyNum };
    const prefix = (newSkuPrefix.trim().toUpperCase() || 'BS-SKU').slice(0, 56);
    const qikinkSkus: Record<string, string> =
      sizingMode === 'apparel'
        ? {
            S: `${prefix}-S`,
            M: `${prefix}-M`,
            L: `${prefix}-L`,
            XL: `${prefix}-XL`,
            XXL: `${prefix}-XXL`,
          }
        : { 'One size': prefix };

    setBusyId('add-product');
    try {
      const uploadedRefs: string[] = [];
      for (const img of newImages) {
        if (img.startsWith('data:')) {
          uploadedRefs.push(await adminUploadProductImage(img));
        } else {
          uploadedRefs.push(img);
        }
      }
      await adminSaveProduct(
        {
          id,
          name: cleanedName,
          price: hasDiscountInput ? discountedNum : regularPriceNum,
          ...(hasDiscountInput ? { originalPrice: regularPriceNum } : {}),
          category: chosenCategory,
          color: cleanedColor,
          description: cleanedDesc,
          imageUrl: uploadedRefs[0],
          imageUrls: uploadedRefs,
          variants,
          qikinkSkus,
          active: true,
          sortOrder: Math.min(10000, products.length),
        },
        true,
      );
      setNewName('');
      setNewDiscountedPrice('');
      setNewColor('');
      setNewDesc('');
      setNewImages([]);
      onNotify(`${cleanedName} added to catalog.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateCoupon(e: FormEvent) {
    e.preventDefault();
    const cleanedCode = normalizeCouponCode(couponCode);
    const val = Math.round(Number(couponValue));
    const minOrder = Math.max(0, Math.round(Number(couponMinOrder) || 0));

    if (cleanedCode.length < 2) {
      onNotify('Coupon code must be at least 2 characters (letters, numbers, - or _).');
      return;
    }
    if (couponType === 'percent' && (!Number.isFinite(val) || val < 1 || val > 90)) {
      onNotify('Percentage discount must be between 1% and 90%.');
      return;
    }
    if (couponType === 'flat' && (!Number.isFinite(val) || val < 1 || val > 100000)) {
      onNotify('Flat discount must be between ₹1 and ₹1,00,000.');
      return;
    }
    if (minOrder > 500000) {
      onNotify('Minimum order amount cannot exceed ₹5,00,000.');
      return;
    }

    setBusyId('create-coupon');
    try {
      await adminCreateCoupon({
        code: cleanedCode,
        discountType: couponType,
        discountValue: val,
        minOrderAmount: minOrder,
      });
      setCouponCode('');
      onNotify(`Coupon ${cleanedCode} saved.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save coupon.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex border-b border-[#c4c1b8] gap-1 overflow-x-auto">
        {(
          [
            ['orders', `Orders (${orders.length})`],
            ['catalog', 'Catalog'],
            ['coupons', `Coupons (${coupons.length})`],
          ] as const
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => onChangeTab(tabKey)}
            className={`font-ui uppercase text-xs px-3 py-2.5 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tabKey
                ? 'border-[#fa291b] text-[#0b0b0c]'
                : 'border-transparent text-[#585855] hover:text-[#0b0b0c]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'orders' && (
        <div className="divide-y divide-[#c4c1b8]">
          {orders.length === 0 ? (
            <p className="text-sm text-[#585855] py-4">No orders placed yet.</p>
          ) : (
            orders.map((order) => {
              const nextStatus = NEXT_STATUS[order.status];
              const edit = qikinkEdits[order.id] ?? {
                qikinkOrderId: order.qikinkOrderId || '',
                trackingUrl: order.trackingUrl || '',
              };

              return (
                <div key={order.id} className="py-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm tabular-nums">
                      {order.orderNumber}
                      {order.userId === 'guest' && (
                        <span className="ml-2 font-ui uppercase text-[10px] px-1.5 py-0.5 bg-[#dfddd6] text-[#2c2c2a]">
                          Guest
                        </span>
                      )}
                    </span>
                    <span className="font-ui uppercase text-xs">
                      {ORDER_STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>

                  <div className="text-xs text-[#585855] tabular-nums">
                    {formatINR(order.total)}
                    {order.couponCode && order.discountAmount
                      ? ` (${order.couponCode}: -${formatINR(order.discountAmount)})`
                      : ''}{' '}
                    · {order.paymentMethod.toUpperCase()} · {order.paid ? 'Paid' : 'Unpaid'} ·{' '}
                    {order.customer.name} ({order.customer.phone})
                  </div>

                  <div className="space-y-1 text-xs">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="text-[#2c2c2a]">
                        {item.name} ({[item.color, item.size].filter(Boolean).join(', ')}) × {item.quantity}
                        {item.qikinkSku ? ` · SKU: ${item.qikinkSku}` : ''}
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-[#585855]">
                    {order.customer.address}, {order.customer.city}, {order.customer.state} -{' '}
                    {order.customer.pincode}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <input
                      placeholder="Qikink Order ID"
                      value={edit.qikinkOrderId}
                      onChange={(e) =>
                        setQikinkEdits({
                          ...qikinkEdits,
                          [order.id]: { ...edit, qikinkOrderId: e.target.value },
                        })
                      }
                      className="bg-white border border-[#bdbab0] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Tracking URL"
                      value={edit.trackingUrl}
                      onChange={(e) =>
                        setQikinkEdits({
                          ...qikinkEdits,
                          [order.id]: { ...edit, trackingUrl: e.target.value },
                        })
                      }
                      className="bg-white border border-[#bdbab0] px-2.5 py-1.5 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={async () => {
                        setBusyId(order.id);
                        try {
                          await adminUpdateOrder(order, {
                            qikinkOrderId: edit.qikinkOrderId.trim(),
                            trackingUrl: edit.trackingUrl.trim(),
                          });
                          onNotify(`Saved tracking for ${order.orderNumber}`);
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'Update failed.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-bold border border-[#0b0b0c] hover:bg-[#0b0b0c] hover:text-white cursor-pointer"
                    >
                      Save tracking
                    </button>

                    {order.status === 'awaiting_payment' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={async () => {
                          setBusyId(order.id);
                          try {
                            const status = await verifyOrderPayment(order);
                            onNotify(`Payment status: ${ORDER_STATUS_LABELS[status]}`);
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Check failed.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-bold border border-[#aba8a0] hover:bg-[#0b0b0c] hover:text-white cursor-pointer"
                      >
                        Check payment
                      </button>
                    )}

                    {nextStatus && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={async () => {
                          setBusyId(order.id);
                          try {
                            await adminUpdateOrder(order, { status: nextStatus });
                            onNotify(
                              `${order.orderNumber} marked ${ORDER_STATUS_LABELS[nextStatus]}.`,
                            );
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Update failed.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-bold bg-[#0b0b0c] text-white cursor-pointer"
                      >
                        Mark {ORDER_STATUS_LABELS[nextStatus].toLowerCase()}
                      </button>
                    )}

                    {!['shipped', 'delivered', 'cancelled'].includes(order.status) && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={async () => {
                          if (confirmCancelId !== order.id) {
                            setConfirmCancelId(order.id);
                            return;
                          }
                          setBusyId(order.id);
                          try {
                            await adminUpdateOrder(order, { status: 'cancelled' });
                            setConfirmCancelId(null);
                            onNotify(`${order.orderNumber} cancelled & stock restored.`);
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Cancel failed.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-bold border border-[#c7190b] text-[#c7190b] hover:bg-[#c7190b] hover:text-white cursor-pointer"
                      >
                        {confirmCancelId === order.id ? 'Confirm cancellation' : 'Cancel order'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'catalog' && (
        <div className="space-y-6">
          <div className="bg-[#eceae4] p-4 border border-[#d4d1c9] space-y-3">
            <h3 className="font-ui uppercase text-base">Manage Categories</h3>
            <form onSubmit={handleAddCategory} className="flex flex-col sm:flex-row gap-2">
              <input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Hoodies, Caps, Posters"
                maxLength={40}
                className="flex-1 min-w-0 bg-white border border-[#bdbab0] px-2.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busyId === 'categories'}
                className="font-ui uppercase text-xs bg-[#fa291b] hover:bg-[#c7190b] text-white px-4 py-2.5 sm:py-2 tracking-wider whitespace-nowrap cursor-pointer"
              >
                Add
              </button>
            </form>

            {categories.length === 0 ? (
              <p className="text-xs text-[#585855]">No categories set. Add one above.</p>
            ) : (
              <div className="divide-y divide-[#d4d1c9] bg-white border border-[#d4d1c9]">
                {categories.map((cat) => (
                  <div key={cat} className="px-3 py-2 flex items-center justify-between text-sm">
                    <span className="font-medium">{cat}</span>
                    <button
                      type="button"
                      disabled={busyId === `del-cat-${cat}`}
                      onClick={() => void handleDeleteCategory(cat)}
                      className="text-xs underline underline-offset-4 text-[#c7190b] cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddProduct}
            className="bg-white p-4 border border-[#d4d1c9] space-y-3"
          >
            <h3 className="font-ui uppercase text-base">Add Product</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                Product Name
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Gully Hoodie"
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm"
                />
              </label>
              <label className="block text-xs">
                Category
                {categories.length > 0 ? (
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm bg-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Hoodies"
                    className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm"
                  />
                )}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                Sizing
                <select
                  value={sizingMode}
                  onChange={(e) => setSizingMode(e.target.value as 'apparel' | 'onesize')}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm bg-white"
                >
                  <option value="apparel">Apparel (S, M, L, XL, XXL)</option>
                  <option value="onesize">One size</option>
                </select>
              </label>
              <label className="block text-xs">
                Stock / Size
                <input
                  type="number"
                  min={0}
                  required
                  value={newStockQty}
                  onChange={(e) => setNewStockQty(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                Regular Price (₹)
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm tabular-nums"
                />
              </label>
              <label className="block text-xs">
                Discounted Price (optional, ₹)
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={newDiscountedPrice}
                  onChange={(e) => setNewDiscountedPrice(e.target.value)}
                  placeholder="Leave blank if no discount"
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                Color (optional)
                <input
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  placeholder="e.g. Washed black"
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm"
                />
              </label>
              <label className="block text-xs">
                Qikink SKU Prefix
                <input
                  value={newSkuPrefix}
                  onChange={(e) => setNewSkuPrefix(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm"
                />
              </label>
            </div>

            <ImageGalleryEditor
              images={newImages}
              onChange={setNewImages}
              processing={imageProcessing}
              onProcessingChange={setImageProcessing}
              onNotify={onNotify}
            />

            <label className="block text-xs">
              Description
              <textarea
                rows={2}
                required
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Heavyweight 240 GSM DHH streetwear piece."
                className="mt-1 w-full border border-[#bdbab0] px-2.5 py-1.5 text-sm"
              />
            </label>

            <button
              type="submit"
              disabled={busyId === 'add-product' || imageProcessing}
              className="font-ui uppercase text-xs bg-[#fa291b] hover:bg-[#c7190b] disabled:opacity-50 text-white px-4 py-2.5 tracking-wider cursor-pointer"
            >
              Add product
            </button>
          </form>

          <div className="space-y-2">
            <h3 className="font-ui uppercase text-base">Manage Stock &amp; Pricing</h3>
            {products.length === 0 ? (
              <p className="text-xs text-[#585855]">No products added yet.</p>
            ) : (
              <div className="divide-y divide-[#d4d1c9]">
                {products.map((p) => {
                  const isEditing = editingProductId === p.id;
                  return (
                    <div key={p.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProductImage
                            src={p.imageUrls?.[0] || p.imageUrl}
                            alt={p.name}
                            className="w-10 h-10 object-cover bg-[#cfcdc7] border border-[#bdbab0] shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-sm font-semibold block truncate">{p.name}</span>
                            <span className="text-xs text-[#585855] tabular-nums">
                              {p.category} · {formatINR(p.price)}
                              {p.originalPrice && p.originalPrice > p.price && (
                                <span className="line-through ml-1 opacity-75">
                                  {formatINR(p.originalPrice)}
                                </span>
                              )}{' '}
                              · {p.imageUrls?.length ?? (p.imageUrl ? 1 : 0)} photo
                              {(p.imageUrls?.length ?? 1) === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingProductId(null);
                                setEditImages([]);
                                setDiscountDraft('');
                              } else {
                                const initialImages =
                                  p.imageUrls && p.imageUrls.length > 0
                                    ? [...p.imageUrls]
                                    : p.imageUrl
                                      ? [p.imageUrl]
                                      : [];
                                const hasDiscount =
                                  typeof p.originalPrice === 'number' && p.originalPrice > p.price;
                                setEditingProductId(p.id);
                                setPriceDraft(
                                  String(hasDiscount ? p.originalPrice : p.price),
                                );
                                setDiscountDraft(hasDiscount ? String(p.price) : '');
                                setVariantDraft({ ...p.variants });
                                setEditImages(initialImages);
                              }
                            }}
                            className="text-xs underline underline-offset-4 cursor-pointer"
                          >
                            {isEditing ? 'Close' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (confirmDeleteProductId !== p.id) {
                                setConfirmDeleteProductId(p.id);
                                return;
                              }
                              try {
                                const allImgs =
                                  p.imageUrls && p.imageUrls.length > 0
                                    ? p.imageUrls
                                    : p.imageUrl;
                                await adminDeleteProduct(p.id, allImgs);
                                setConfirmDeleteProductId(null);
                                onNotify(`Removed ${p.name}.`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Delete failed.');
                              }
                            }}
                            className="text-xs underline underline-offset-4 text-[#c7190b] cursor-pointer"
                          >
                            {confirmDeleteProductId === p.id ? 'Confirm remove' : 'Remove'}
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="bg-[#eceae4] p-3 space-y-3">
                          <ImageGalleryEditor
                            images={editImages}
                            onChange={setEditImages}
                            processing={imageProcessing}
                            onProcessingChange={setImageProcessing}
                            onNotify={onNotify}
                            compact
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <label className="text-xs block">
                              Regular Price (₹)
                              <input
                                type="number"
                                min={1}
                                max={1000000}
                                value={priceDraft}
                                onChange={(e) => setPriceDraft(e.target.value)}
                                className="mt-1 w-full bg-white border border-[#bdbab0] px-2 py-1 text-xs tabular-nums"
                              />
                            </label>
                            <label className="text-xs block">
                              Discounted Price (optional, ₹)
                              <input
                                type="number"
                                min={1}
                                max={1000000}
                                value={discountDraft}
                                onChange={(e) => setDiscountDraft(e.target.value)}
                                placeholder="No discount"
                                className="mt-1 w-full bg-white border border-[#bdbab0] px-2 py-1 text-xs tabular-nums"
                              />
                            </label>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {Object.entries(variantDraft).map(([size, count]) => (
                              <label key={size} className="text-xs block">
                                {size}
                                <input
                                  type="number"
                                  min={0}
                                  max={10000}
                                  value={count}
                                  onChange={(e) =>
                                    setVariantDraft({
                                      ...variantDraft,
                                      [size]: Math.min(
                                        10000,
                                        Math.max(0, Math.floor(Number(e.target.value) || 0)),
                                      ),
                                    })
                                  }
                                  className="mt-1 w-full bg-white border border-[#bdbab0] px-2 py-1 text-xs tabular-nums"
                                />
                              </label>
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={busyId === `edit-${p.id}` || imageProcessing}
                            onClick={async () => {
                              const regularPrice = Math.round(Number(priceDraft) || p.price);
                              const hasDiscount = discountDraft.trim().length > 0;
                              const discountedPrice = hasDiscount
                                ? Math.round(Number(discountDraft))
                                : 0;

                              if (regularPrice <= 0 || regularPrice > 1000000) {
                                onNotify('Enter a valid regular price (₹1 – ₹10,00,000).');
                                return;
                              }
                              if (
                                hasDiscount &&
                                (!Number.isFinite(discountedPrice) ||
                                  discountedPrice <= 0 ||
                                  discountedPrice >= regularPrice)
                              ) {
                                onNotify(
                                  'Discounted price must be at least ₹1 and less than regular price.',
                                );
                                return;
                              }
                              if (editImages.length === 0) {
                                onNotify('Keep at least 1 product image.');
                                return;
                              }
                              setBusyId(`edit-${p.id}`);
                              try {
                                const prevImages =
                                  p.imageUrls && p.imageUrls.length > 0
                                    ? p.imageUrls
                                    : p.imageUrl
                                      ? [p.imageUrl]
                                      : [];
                                const finalUrls: string[] = [];
                                for (const img of editImages) {
                                  if (img.startsWith('data:')) {
                                    finalUrls.push(await adminUploadProductImage(img));
                                  } else {
                                    finalUrls.push(img);
                                  }
                                }
                                await adminSaveProduct(
                                  {
                                    ...p,
                                    price: hasDiscount ? discountedPrice : regularPrice,
                                    originalPrice: hasDiscount ? regularPrice : undefined,
                                    variants: variantDraft,
                                    imageUrl: finalUrls[0],
                                    imageUrls: finalUrls,
                                  },
                                  false,
                                );
                                const removedImages = prevImages.filter(
                                  (oldUrl) => !finalUrls.includes(oldUrl),
                                );
                                await Promise.all(
                                  removedImages.map((url) => adminDeleteProductImage(url)),
                                );
                                setEditingProductId(null);
                                setEditImages([]);
                                setDiscountDraft('');
                                onNotify(`Updated ${p.name}.`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Update failed.');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="font-ui uppercase text-xs bg-[#0b0b0c] text-white px-3 py-1.5 disabled:opacity-50 cursor-pointer"
                          >
                            Save changes
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'coupons' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateCoupon}
            className="bg-white p-4 border border-[#d4d1c9] space-y-3"
          >
            <h3 className="font-ui uppercase text-base">Create Coupon</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                Coupon Code
                <input
                  required
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="DROP10"
                  maxLength={24}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm uppercase"
                />
              </label>
              <label className="block text-xs">
                Discount Type
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as CouponDiscountType)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm bg-white"
                >
                  <option value="percent">Percentage (% off)</option>
                  <option value="flat">Flat amount (₹ off)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                {couponType === 'percent' ? 'Discount (%)' : 'Discount (₹)'}
                <input
                  type="number"
                  required
                  min={1}
                  max={couponType === 'percent' ? 90 : 100000}
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm tabular-nums"
                />
              </label>
              <label className="block text-xs">
                Minimum Order (₹)
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={couponMinOrder}
                  onChange={(e) => setCouponMinOrder(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm tabular-nums"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={busyId === 'create-coupon'}
              className="font-ui uppercase text-xs bg-[#fa291b] hover:bg-[#c7190b] disabled:opacity-50 text-white px-4 py-2.5 tracking-wider cursor-pointer"
            >
              Save coupon
            </button>
          </form>

          <div className="space-y-2">
            <h3 className="font-ui uppercase text-base">Active &amp; Saved Coupons</h3>
            {coupons.length === 0 ? (
              <p className="text-xs text-[#585855]">No coupons created yet.</p>
            ) : (
              <div className="divide-y divide-[#d4d1c9] bg-white border border-[#d4d1c9]">
                {coupons.map((c) => (
                  <div
                    key={c.code}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-ui uppercase font-bold text-[#0b0b0c]">
                          {c.code}
                        </span>
                        <span
                          className={`text-[11px] font-ui uppercase px-1.5 py-0.5 ${
                            c.active
                              ? 'bg-[#0b0b0c] text-white'
                              : 'bg-[#dfddd6] text-[#585855]'
                          }`}
                        >
                          {c.active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <div className="text-xs text-[#585855] tabular-nums mt-0.5">
                        {c.discountType === 'percent'
                          ? `${c.discountValue}% OFF`
                          : `${formatINR(c.discountValue)} OFF`}
                        {c.minOrderAmount > 0
                          ? ` · Min order ${formatINR(c.minOrderAmount)}`
                          : ' · No minimum'}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={busyId === `toggle-${c.code}`}
                        onClick={async () => {
                          setBusyId(`toggle-${c.code}`);
                          try {
                            await adminToggleCoupon(c);
                            onNotify(
                              `${c.code} ${c.active ? 'paused' : 'activated'}.`,
                            );
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Update failed.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="text-xs underline underline-offset-4 cursor-pointer"
                      >
                        {c.active ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `del-${c.code}`}
                        onClick={async () => {
                          setBusyId(`del-${c.code}`);
                          try {
                            await adminDeleteCoupon(c.code);
                            onNotify(`Deleted coupon ${c.code}.`);
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Delete failed.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="text-xs underline underline-offset-4 text-[#c7190b] cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
