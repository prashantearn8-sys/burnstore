import { useState } from 'react';
import type { User } from 'firebase/auth';
import { ORDER_STATUS_LABELS, formatINR } from '../../data/defaultCatalog';
import { cancelOrderAndRestoreStock, verifyOrderPayment } from '../../lib/storeService';
import type { Order } from '../../types/store';
import { ProductImage } from '../ProductImage';

interface OrdersViewProps {
  user: User | null;
  orders: Order[];
  onSignIn: () => Promise<void>;
  onShopDrop: () => void;
  onNotify: (msg: string) => void;
}

function formatDate(createdAt: unknown): string {
  if (!createdAt) return 'Just now';
  if (typeof createdAt === 'string') {
    const d = new Date(createdAt);
    return Number.isNaN(d.getTime())
      ? 'Recent'
      : d.toLocaleDateString('en-IN', { dateStyle: 'medium' });
  }
  if (typeof createdAt === 'object' && createdAt !== null && 'toDate' in createdAt) {
    return (createdAt as { toDate: () => Date })
      .toDate()
      .toLocaleDateString('en-IN', { dateStyle: 'medium' });
  }
  return 'Recent';
}

export function OrdersView({
  user,
  orders,
  onSignIn,
  onShopDrop,
  onNotify,
}: OrdersViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!user && orders.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-[#585855]">
          Guest orders placed on this device appear here. Sign in with Google to view your synced
          Burnstore order history across devices.
        </p>
        <button
          type="button"
          onClick={() => void onSignIn()}
          className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-[#585855]">No orders yet.</p>
        <button
          type="button"
          onClick={onShopDrop}
          className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
        >
          Shop the drop
        </button>
      </div>
    );
  }

  return (
    <div className="divide-y divide-[#c4c1b8]">
      {!user && (
        <div className="pb-4 flex items-center justify-between gap-3 text-xs text-[#585855]">
          <span>Showing guest orders saved on this browser.</span>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="font-ui uppercase text-[#0b0b0c] underline underline-offset-4 hover:text-[#fa291b] shrink-0 cursor-pointer"
          >
            Sign in
          </button>
        </div>
      )}
      {orders.map((order) => (
        <div key={order.id} className="py-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-sm tabular-nums">{order.orderNumber}</span>
            <span className="font-ui uppercase text-xs tracking-wider text-[#0b0b0c]">
              {ORDER_STATUS_LABELS[order.status] || order.status}
            </span>
          </div>

          <div className="text-xs text-[#585855] tabular-nums">
            {formatDate(order.createdAt)} ·{' '}
            {order.paid ? 'Paid' : order.paymentMethod === 'cod' ? 'COD' : 'Unpaid'} ·{' '}
            {formatINR(order.total)}
            {order.couponCode && order.discountAmount
              ? ` (${order.couponCode}: -${formatINR(order.discountAmount)})`
              : ''}
          </div>

          <div className="space-y-2">
            {order.items.map((item, idx) => (
              <div key={`${item.id}-${item.size}-${idx}`} className="flex items-center gap-3">
                <ProductImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-12 h-12 object-cover bg-[#cfcdc7] shrink-0"
                />
                <div className="min-w-0 text-sm">
                  <div className="font-ui uppercase truncate">{item.name}</div>
                  <div className="text-xs text-[#585855] tabular-nums">
                    {[item.color, `${item.size} × ${item.quantity}`].filter(Boolean).join(' · ')}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-[#585855] leading-relaxed">
            {order.customer.name}, {order.customer.address}, {order.customer.city},{' '}
            {order.customer.state} - {order.customer.pincode} · {order.customer.phone}
          </p>

          {(order.qikinkOrderId || order.trackingUrl) && (
            <div className="bg-[#eceae4] p-2.5 text-xs space-y-1">
              {order.qikinkOrderId && (
                <div>
                  Fulfillment Ref: <span className="font-semibold">{order.qikinkOrderId}</span>
                </div>
              )}
              {order.trackingUrl && /^https?:\/\//i.test(order.trackingUrl) && (
                <div>
                  <a
                    href={order.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 text-[#c7190b]"
                  >
                    Track shipment
                  </a>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {order.status === 'awaiting_payment' && order.razorpayPayUrl && (
              <a
                href={order.razorpayPayUrl}
                className="px-3 py-2 text-xs font-bold bg-[#0b0b0c] text-white cursor-pointer"
              >
                Pay now
              </a>
            )}
            {order.status === 'awaiting_payment' && (
              <button
                type="button"
                disabled={busyId === order.id}
                onClick={async () => {
                  setBusyId(order.id);
                  try {
                    const next = await verifyOrderPayment(order);
                    onNotify(`Payment status: ${ORDER_STATUS_LABELS[next]}`);
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Unable to check payment.');
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="px-3 py-2 text-xs font-bold border border-[#aba8a0] hover:bg-[#0b0b0c] hover:text-white cursor-pointer"
              >
                Check payment
              </button>
            )}
            {user && order.status === 'pending_fulfillment' && !order.paid && (
              <button
                type="button"
                disabled={busyId === order.id}
                onClick={async () => {
                  setBusyId(order.id);
                  try {
                    await cancelOrderAndRestoreStock(order);
                    onNotify('Order cancelled.');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Could not cancel order.');
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="px-3 py-2 text-xs font-bold border border-[#aba8a0] hover:bg-[#0b0b0c] hover:text-white cursor-pointer"
              >
                Cancel order
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
