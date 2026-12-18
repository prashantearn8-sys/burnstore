import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { calculateShipping, formatINR } from '../../data/defaultCatalog';
import { placeOrderCheckout } from '../../lib/storeService';
import { ProductImage } from '../ProductImage';
import type {
  CartItem,
  CustomerAddress,
  PaymentMethod,
  Product,
  ServerConfigStatus,
  StoreConfig,
  UserProfile,
} from '../../types/store';

interface BagAndCheckoutViewProps {
  mode: 'bag' | 'checkout';
  bag: CartItem[];
  products: Product[];
  catalogInFirestore: boolean;
  storeConfig: StoreConfig;
  serverStatus: ServerConfigStatus;
  user: User | null;
  userProfile: UserProfile | null;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onGoCheckout: () => void;
  onBackToBag: () => void;
  onShopDrop: () => void;
  onOpenOrders: () => void;
  onSignIn: () => Promise<void>;
  onCheckoutSuccess: (result: {
    orderId: string;
    orderNumber: string;
    isDemo: boolean;
  }) => void;
  onNotify: (msg: string) => void;
}

export function BagAndCheckoutView({
  mode,
  bag,
  products,
  catalogInFirestore,
  storeConfig,
  serverStatus,
  user,
  userProfile,
  onUpdateQty,
  onRemoveItem,
  onGoCheckout,
  onBackToBag,
  onShopDrop,
  onOpenOrders,
  onSignIn,
  onCheckoutSuccess,
  onNotify,
}: BagAndCheckoutViewProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());

  const [form, setForm] = useState<CustomerAddress>(() => ({
    name: userProfile?.savedAddress?.name || user?.displayName || '',
    email: user?.email || '',
    phone: userProfile?.savedAddress?.phone || '',
    address: userProfile?.savedAddress?.address || '',
    city: userProfile?.savedAddress?.city || '',
    state: userProfile?.savedAddress?.state || '',
    pincode: userProfile?.savedAddress?.pincode || '',
  }));

  const resolvedLines = bag
    .map((line, index) => {
      const product = products.find((p) => p.id === line.id);
      if (!product) return null;
      const maxStock = product.variants[line.size] ?? 0;
      return { line, index, product, maxStock };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = resolvedLines.reduce(
    (sum, item) => sum + item.product.price * item.line.qty,
    0,
  );
  const shippingFee = calculateShipping(
    subtotal,
    storeConfig.freeShippingThreshold,
    storeConfig.shippingFee,
  );
  const total = subtotal + shippingFee;
  const remainingForFree = Math.max(0, storeConfig.freeShippingThreshold - subtotal);

  if (mode === 'bag') {
    if (resolvedLines.length === 0) {
      return (
        <div className="space-y-4">
          <p className="text-sm text-[#585855]">Your bag is empty.</p>
          <button
            type="button"
            onClick={onShopDrop}
            className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
          >
            Shop the drop
          </button>
          <button
            type="button"
            onClick={onOpenOrders}
            className="text-sm underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b] cursor-pointer"
          >
            My orders
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        <div className="bg-[#eceae4] px-3.5 py-2.5 text-xs text-[#2c2c2a]">
          {remainingForFree === 0
            ? 'Free shipping unlocked on this order.'
            : `Add ${formatINR(remainingForFree)} more to unlock free shipping.`}
        </div>

        <div className="divide-y divide-[#d4d1c9]">
          {resolvedLines.map(({ line, index, product, maxStock }) => (
            <div key={`${line.id}-${line.size}`} className="py-4 flex gap-3.5 items-start">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                className="w-20 h-20 object-cover bg-[#cfcdc7] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="font-ui uppercase text-base text-[#0b0b0c] truncate">
                  {product.name}
                </div>
                <div className="text-xs text-[#585855] mt-0.5 tabular-nums">
                  {line.size} · {formatINR(product.price * line.qty)}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="inline-flex items-center border border-[#aba8a0]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => onUpdateQty(index, -1)}
                      className="w-8 h-8 flex items-center justify-center hover:bg-[#eceae4] cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm font-medium tabular-nums">
                      {line.qty}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={line.qty >= Math.min(10, maxStock)}
                      onClick={() => onUpdateQty(index, 1)}
                      className="w-8 h-8 flex items-center justify-center hover:bg-[#eceae4] disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(index)}
                    className="text-xs underline underline-offset-4 text-[#585855] hover:text-[#fa291b] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>

                {line.qty > maxStock && (
                  <p className="text-xs text-[#c7190b] mt-1.5">
                    Only {maxStock} available right now
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-[#c4c1b8] pt-4 space-y-2 text-sm tabular-nums">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Shipping</span>
            <span>{shippingFee === 0 ? 'Free' : formatINR(shippingFee)}</span>
          </div>
          <div className="flex justify-between font-bold text-base pt-2 border-t border-[#d4d1c9]">
            <span>Total</span>
            <span>{formatINR(total)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoCheckout}
          className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
        >
          Checkout
        </button>

        <div className="flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={onOpenOrders}
            className="underline underline-offset-4 hover:text-[#fa291b] cursor-pointer"
          >
            My orders
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBackToBag}
          className="text-sm underline underline-offset-4 hover:text-[#fa291b] cursor-pointer"
        >
          Back to bag
        </button>
        <div className="bg-[#eceae4] p-5 border border-[#d4d1c9] space-y-3">
          <h3 className="font-ui uppercase text-lg">Sign in to complete your order</h3>
          <p className="text-sm text-[#585855]">
            Sign in with your Google account so your order receipt, Razorpay verification, and
            shipment tracking stay linked to you.
          </p>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  const isDemoMode = !serverStatus.razorpayConfigured || serverStatus.storeMode === 'demo';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const cleanCustomer: CustomerAddress = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
    };

    if (!/^[6-9][0-9]{9}$/.test(cleanCustomer.phone)) {
      onNotify('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(cleanCustomer.pincode)) {
      onNotify('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await placeOrderCheckout({
        bag,
        products,
        catalogInFirestore,
        storeConfig,
        customer: cleanCustomer,
        paymentMethod,
        requestId,
      });

      if (result.payUrl) {
        window.location.assign(result.payUrl);
        return;
      }

      onCheckoutSuccess({
        orderId: result.orderId,
        orderNumber: result.orderNumber,
        isDemo: result.isDemo,
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <button
        type="button"
        onClick={onBackToBag}
        className="text-sm underline underline-offset-4 hover:text-[#fa291b] cursor-pointer"
      >
        Edit bag
      </button>

      {isDemoMode && (
        <div className="bg-[#eceae4] p-3.5 text-xs text-[#2c2c2a] leading-relaxed border border-[#d4d1c9]">
          <strong>Razorpay demo mode active</strong> — Orders save directly to Firestore for
          fulfillment. Live payment links activate automatically when Razorpay secrets are set on
          the server.
        </div>
      )}

      <h3 className="font-ui uppercase text-lg pt-1">Delivery in India</h3>

      <label className="block text-sm">
        Full name
        <input
          required
          minLength={2}
          maxLength={90}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm focus:outline-2 focus:outline-[#0b0b0c]"
        />
      </label>

      <label className="block text-sm">
        Email
        <input
          type="email"
          required
          maxLength={120}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm focus:outline-2 focus:outline-[#0b0b0c]"
        />
      </label>

      <label className="block text-sm">
        Mobile number (10 digits)
        <input
          type="tel"
          required
          pattern="[6-9][0-9]{9}"
          placeholder="9876543210"
          maxLength={10}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
          className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm tabular-nums focus:outline-2 focus:outline-[#0b0b0c]"
        />
      </label>

      <label className="block text-sm">
        Street address
        <input
          required
          minLength={5}
          maxLength={240}
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm focus:outline-2 focus:outline-[#0b0b0c]"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-sm">
          City
          <input
            required
            minLength={2}
            maxLength={90}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm focus:outline-2 focus:outline-[#0b0b0c]"
          />
        </label>

        <label className="block text-sm">
          State
          <input
            required
            minLength={2}
            maxLength={90}
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
            className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm focus:outline-2 focus:outline-[#0b0b0c]"
          />
        </label>
      </div>

      <label className="block text-sm">
        PIN code (6 digits)
        <input
          required
          inputMode="numeric"
          pattern="[1-9][0-9]{5}"
          maxLength={6}
          placeholder="400001"
          value={form.pincode}
          onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })}
          className="mt-1.5 w-full bg-white border border-[#bdbab0] px-3 py-2.5 text-sm tabular-nums focus:outline-2 focus:outline-[#0b0b0c]"
        />
      </label>

      <h3 className="font-ui uppercase text-lg pt-2">Payment</h3>

      <div className="space-y-2.5 text-sm">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="radio"
            name="payment"
            checked={paymentMethod === 'razorpay'}
            onChange={() => setPaymentMethod('razorpay')}
            className="accent-[#0b0b0c]"
          />
          <span>UPI or Card via Razorpay {isDemoMode ? '(Simulated)' : ''}</span>
        </label>

        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="radio"
            name="payment"
            checked={paymentMethod === 'cod'}
            onChange={() => setPaymentMethod('cod')}
            className="accent-[#0b0b0c]"
          />
          <span>Cash on delivery (COD)</span>
        </label>
      </div>

      <div className="border-t border-[#c4c1b8] pt-4 space-y-1.5 text-sm tabular-nums">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatINR(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span>Shipping</span>
          <span>{shippingFee === 0 ? 'Free' : formatINR(shippingFee)}</span>
        </div>
        <div className="flex justify-between font-bold text-base pt-2 border-t border-[#d4d1c9]">
          <span>Total</span>
          <span>{formatINR(total)}</span>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] disabled:opacity-45 text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
      >
        {submitting
          ? 'Processing...'
          : paymentMethod === 'razorpay' && !isDemoMode
            ? 'Pay via Razorpay'
            : 'Place order'}
      </button>
    </form>
  );
}
