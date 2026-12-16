import { useEffect, useState, type FormEvent } from 'react';
import { ORDER_STATUS_LABELS, formatINR } from '../../data/defaultCatalog';
import {
  adminDeleteProduct,
  adminSaveProduct,
  adminSaveStoreConfig,
  adminUpdateOrder,
  verifyOrderPayment,
} from '../../lib/storeService';
import type {
  Order,
  OrderStatus,
  Product,
  StoreConfig,
} from '../../types/store';

interface AdminConsoleViewProps {
  activeTab: 'orders' | 'catalog';
  onChangeTab: (tab: 'orders' | 'catalog') => void;
  products: Product[];
  categories: string[];
  orders: Order[];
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
  storeConfig,
  onNotify,
}: AdminConsoleViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [qikinkEdits, setQikinkEdits] = useState<
    Record<string, { qikinkOrderId: string; trackingUrl: string }>
  >({});

  const [dropTitle, setDropTitle] = useState(storeConfig.dropTitle);
  const [newCategoryName, setNewCategoryName] = useState('');

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<string>(categories[0] || 'T-Shirts');
  const [sizingMode, setSizingMode] = useState<'apparel' | 'onesize'>('apparel');
  const [newPrice, setNewPrice] = useState('999');
  const [newColor, setNewColor] = useState('Washed black');
  const [newDesc, setNewDesc] = useState('');
  const [newImage, setNewImage] = useState('');
  const [newDropLabel, setNewDropLabel] = useState('Drop 001');
  const [newSkuPrefix, setNewSkuPrefix] = useState('BS-01');
  const [newStockQty, setNewStockQty] = useState('15');

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState<string>('');
  const [variantDraft, setVariantDraft] = useState<Record<string, number>>({});

  useEffect(() => {
    setDropTitle(storeConfig.dropTitle);
  }, [storeConfig]);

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
    const priceNum = Number(newPrice);
    const qtyNum = Math.max(0, Math.floor(Number(newStockQty) || 0));
    const chosenCategory = newCategory.trim() || categories[0] || 'Merch';
    if (!newName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      onNotify('Enter a valid product name and INR price.');
      return;
    }
    if (!newImage.trim()) {
      onNotify('Enter an image URL or path for the product.');
      return;
    }

    const id = `p_${Date.now().toString(36)}`;
    const variants: Record<string, number> =
      sizingMode === 'apparel'
        ? { S: qtyNum, M: qtyNum, L: qtyNum, XL: qtyNum, XXL: qtyNum }
        : { 'One size': qtyNum };
    const prefix = newSkuPrefix.trim().toUpperCase() || 'BS-SKU';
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
      await adminSaveProduct(
        {
          id,
          name: newName.trim(),
          price: Math.round(priceNum),
          category: chosenCategory,
          color: newColor.trim() || 'Black',
          description: newDesc.trim() || 'Limited Desi Hip-Hop drop piece.',
          imageUrl: newImage.trim(),
          variants,
          qikinkSkus,
          dropLabel: newDropLabel.trim() || 'Drop 001',
          active: true,
          sortOrder: products.length,
        },
        true,
      );
      setNewName('');
      setNewDesc('');
      setNewImage('');
      onNotify(`${newName.trim()} added to catalog.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save product.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex border-b border-[#c4c1b8] gap-1">
        {(
          [
            ['orders', `Orders (${orders.length})`],
            ['catalog', 'Catalog & Drop'],
          ] as const
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            onClick={() => onChangeTab(tabKey)}
            className={`font-ui uppercase text-xs px-3 py-2.5 border-b-2 transition-colors cursor-pointer ${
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
                    <span className="font-bold text-sm tabular-nums">{order.orderNumber}</span>
                    <span className="font-ui uppercase text-xs">
                      {ORDER_STATUS_LABELS[order.status] || order.status}
                    </span>
                  </div>

                  <div className="text-xs text-[#585855] tabular-nums">
                    {formatINR(order.total)} · {order.paymentMethod.toUpperCase()} ·{' '}
                    {order.paid ? 'Paid' : 'Unpaid'} · {order.customer.name} ({order.customer.phone})
                  </div>

                  <div className="space-y-1 text-xs">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="text-[#2c2c2a]">
                        {item.name} ({item.color}, {item.size}) × {item.quantity}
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

          <div className="bg-[#eceae4] p-4 border border-[#d4d1c9] space-y-3">
            <h3 className="font-ui uppercase text-base">Drop Title</h3>
            <label className="block text-xs">
              Active Drop Label
              <input
                value={dropTitle}
                onChange={(e) => setDropTitle(e.target.value)}
                className="mt-1 w-full bg-white border border-[#bdbab0] px-2.5 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              disabled={busyId === 'save-config'}
              onClick={async () => {
                setBusyId('save-config');
                try {
                  await adminSaveStoreConfig({
                    dropTitle: dropTitle.trim() || 'Drop 001',
                    freeShippingThreshold: storeConfig.freeShippingThreshold,
                    shippingFee: storeConfig.shippingFee,
                    categories,
                  });
                  onNotify('Drop settings saved.');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Save failed.');
                } finally {
                  setBusyId(null);
                }
              }}
              className="font-ui uppercase text-xs bg-[#0b0b0c] text-white px-4 py-2.5 tracking-wider cursor-pointer"
            >
              Save drop title
            </button>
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
                Price (₹)
                <input
                  type="number"
                  min={1}
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm tabular-nums"
                />
              </label>
              <label className="block text-xs">
                Color
                <input
                  required
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="mt-1 w-full border border-[#bdbab0] px-2.5 py-2 sm:py-1.5 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs">
                Drop Label
                <input
                  value={newDropLabel}
                  onChange={(e) => setNewDropLabel(e.target.value)}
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

            <label className="block text-xs">
              Image Path or URL
              <input
                required
                value={newImage}
                onChange={(e) => setNewImage(e.target.value)}
                placeholder="https://... or /assets/..."
                className="mt-1 w-full border border-[#bdbab0] px-2.5 py-1.5 text-xs"
              />
            </label>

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
              disabled={busyId === 'add-product'}
              className="font-ui uppercase text-xs bg-[#fa291b] hover:bg-[#c7190b] text-white px-4 py-2.5 tracking-wider cursor-pointer"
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
                        <span className="text-sm font-semibold">
                          {p.name}{' '}
                          <span className="text-xs font-normal text-[#585855] tabular-nums">
                            ({p.category} · {formatINR(p.price)})
                          </span>
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditing) {
                                setEditingProductId(null);
                              } else {
                                setEditingProductId(p.id);
                                setPriceDraft(String(p.price));
                                setVariantDraft({ ...p.variants });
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
                                await adminDeleteProduct(p.id);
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
                        <div className="bg-[#eceae4] p-3 space-y-2.5">
                          <label className="text-xs block">
                            Price (₹)
                            <input
                              type="number"
                              min={1}
                              value={priceDraft}
                              onChange={(e) => setPriceDraft(e.target.value)}
                              className="mt-1 w-full bg-white border border-[#bdbab0] px-2 py-1 text-xs tabular-nums"
                            />
                          </label>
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
                                      [size]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                                    })
                                  }
                                  className="mt-1 w-full bg-white border border-[#bdbab0] px-2 py-1 text-xs tabular-nums"
                                />
                              </label>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              const nextPrice = Math.round(Number(priceDraft) || p.price);
                              if (nextPrice <= 0) {
                                onNotify('Enter a valid price.');
                                return;
                              }
                              try {
                                await adminSaveProduct(
                                  { ...p, price: nextPrice, variants: variantDraft },
                                  false,
                                );
                                setEditingProductId(null);
                                onNotify(`Updated ${p.name}.`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Update failed.');
                              }
                            }}
                            className="font-ui uppercase text-xs bg-[#0b0b0c] text-white px-3 py-1.5 cursor-pointer"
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
    </div>
  );
}
