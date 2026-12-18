import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { ATTACHED_ASSETS, formatINR } from '../data/defaultCatalog';
import { ProductDetailView } from './drawers/ProductDetailView';
import { BagAndCheckoutView } from './drawers/BagAndCheckoutView';
import { OrdersView } from './drawers/OrdersView';
import { AdminConsoleView } from './drawers/AdminConsoleView';
import { ProductImage } from './ProductImage';
import type {
  CartItem,
  DrawerScreen,
  Order,
  Product,
  ServerConfigStatus,
  StoreConfig,
  UserProfile,
} from '../types/store';

interface DrawerShellProps {
  screen: DrawerScreen;
  onClose: () => void;
  onChangeScreen: (next: DrawerScreen) => void;
  products: Product[];
  categories: string[];
  catalogInFirestore: boolean;
  storeConfig: StoreConfig;
  serverStatus: ServerConfigStatus;
  bag: CartItem[];
  wishlist: string[];
  user: User | null;
  isAdmin: boolean;
  userProfile: UserProfile | null;
  userOrders: Order[];
  allOrders: Order[];
  onToggleWishlist: (id: string) => void;
  onAddToBag: (productId: string, size: string) => void;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onClearBag: () => void;
  onSelectCategory: (cat: 'All' | Product['category']) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function DrawerShell({
  screen,
  onClose,
  onChangeScreen,
  products,
  categories,
  catalogInFirestore,
  storeConfig,
  serverStatus,
  bag,
  wishlist,
  user,
  isAdmin,
  userProfile,
  userOrders,
  allOrders,
  onToggleWishlist,
  onAddToBag,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
  onSelectCategory,
  onSignIn,
  onSignOut,
  onNotify,
}: DrawerShellProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!screen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, onClose]);

  if (!screen) return null;

  let title = '';
  if (screen.type === 'product') {
    title = products.find((p) => p.id === screen.productId)?.category || 'Product';
  }
  else if (screen.type === 'search') title = 'Search';
  else if (screen.type === 'wishlist') title = 'Wishlist';
  else if (screen.type === 'bag') title = 'Your bag';
  else if (screen.type === 'checkout') title = 'Checkout';
  else if (screen.type === 'success') title = 'Order received';
  else if (screen.type === 'orders') title = 'My orders';
  else if (screen.type === 'story') title = 'Our story';
  else if (screen.type === 'shipping') title = 'Shipping & returns';
  else if (screen.type === 'account') title = 'Account';
  else if (screen.type === 'admin') title = 'Manage store';
  else if (screen.type === 'menu') title = 'Menu';

  const searchWords = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const searchMatches = products.filter((p) => {
    if (p.active === false) return false;
    if (searchWords.length === 0) return true;
    const haystack = [p.name, p.description, p.color, p.category]
      .join(' ')
      .toLowerCase()
      .replaceAll('-', '');
    return searchWords.every((w) => haystack.includes(w.replaceAll('-', '').replace(/s$/, '')));
  });

  const savedProducts = wishlist
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="animate-backdrop-fade fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className={`animate-drawer-slide h-full bg-[#f7f6f2] text-[#0b0b0c] overflow-y-auto shadow-2xl w-full ${
          screen.type === 'admin' ? 'max-w-[560px]' : 'max-w-[480px]'
        }`}
      >
        <div className="sticky top-0 z-10 bg-[#f7f6f2] px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#cccac2] flex items-center justify-between">
          <h2 id="drawer-title" className="font-display uppercase text-2xl sm:text-3xl leading-none">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center hover:text-[#fa291b] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {screen.type === 'product' &&
            (() => {
              const prod = products.find((p) => p.id === screen.productId);
              if (!prod) return <p className="text-sm text-[#585855]">Product not found.</p>;
              return (
                <ProductDetailView
                  product={prod}
                  isSaved={wishlist.includes(prod.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToBag={onAddToBag}
                />
              );
            })()}

          {screen.type === 'search' && (
            <div className="space-y-4">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search products"
                placeholder="Try tees, notebooks, boombox or caps…"
                className="w-full bg-white border border-[#bdbab0] px-3.5 py-2.5 text-sm focus:outline-2 focus:outline-[#0b0b0c]"
              />
              {searchMatches.length === 0 ? (
                <p className="text-sm text-[#585855]">No matches. Try a different search.</p>
              ) : (
                <div className="divide-y divide-[#d4d1c9]">
                  {searchMatches.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangeScreen({ type: 'product', productId: p.id })}
                      className="w-full py-3.5 flex items-center gap-3.5 text-left hover:bg-[#eceae4]/60 transition-colors cursor-pointer"
                    >
                      <ProductImage
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-16 h-16 object-cover bg-[#cfcdc7] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-ui uppercase text-base truncate">{p.name}</div>
                        <div className="text-sm font-bold tabular-nums">{formatINR(p.price)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {screen.type === 'wishlist' &&
            (savedProducts.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-[#585855]">
                  Tap the heart on a piece to save it here.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('All');
                    onClose();
                  }}
                  className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
                >
                  Shop the drop
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#d4d1c9]">
                {savedProducts.map((p) => (
                  <div key={p.id} className="py-3.5 flex items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => onChangeScreen({ type: 'product', productId: p.id })}
                      className="flex-1 flex items-center gap-3.5 text-left min-w-0 cursor-pointer"
                    >
                      <ProductImage
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-16 h-16 object-cover bg-[#cfcdc7] shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-ui uppercase text-base truncate">{p.name}</div>
                        <div className="text-sm font-bold tabular-nums">{formatINR(p.price)}</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(p.id)}
                      aria-label={`Remove ${p.name} from wishlist`}
                      className="w-9 h-9 flex items-center justify-center hover:text-[#fa291b] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ))}

          {(screen.type === 'bag' || screen.type === 'checkout') && (
            <BagAndCheckoutView
              mode={screen.type}
              bag={bag}
              products={products}
              catalogInFirestore={catalogInFirestore}
              storeConfig={storeConfig}
              serverStatus={serverStatus}
              user={user}
              userProfile={userProfile}
              onUpdateQty={onUpdateQty}
              onRemoveItem={onRemoveItem}
              onGoCheckout={() => onChangeScreen({ type: 'checkout' })}
              onBackToBag={() => onChangeScreen({ type: 'bag' })}
              onShopDrop={() => {
                onSelectCategory('All');
                onClose();
              }}
              onOpenOrders={() => onChangeScreen({ type: 'orders' })}
              onSignIn={onSignIn}
              onCheckoutSuccess={(result) => {
                onClearBag();
                onChangeScreen({
                  type: 'success',
                  orderId: result.orderId,
                  orderNumber: result.orderNumber,
                  isDemo: result.isDemo,
                });
              }}
              onNotify={onNotify}
            />
          )}

          {screen.type === 'success' && (
            <div className="space-y-4">
              <h3 className="font-ui uppercase text-2xl tabular-nums">{screen.orderNumber}</h3>
              <p className="text-sm text-[#2c2c2a] leading-relaxed">
                {screen.isDemo
                  ? 'Order saved as pending fulfillment in demo payment mode. Track your order status anytime in My orders.'
                  : 'Order confirmed and queued for fulfillment. Track your order status anytime in My orders.'}
              </p>
              <button
                type="button"
                onClick={() => onChangeScreen({ type: 'orders' })}
                className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
              >
                My orders
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onChangeScreen({ type: 'admin', tab: 'orders' })}
                  className="w-full font-ui uppercase bg-[#0b0b0c] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
                >
                  Manage orders
                </button>
              )}
            </div>
          )}

          {screen.type === 'orders' && (
            <OrdersView
              user={user}
              orders={userOrders}
              onSignIn={onSignIn}
              onShopDrop={() => {
                onSelectCategory('All');
                onClose();
              }}
              onNotify={onNotify}
            />
          )}

          {screen.type === 'story' && (
            <div className="space-y-4">
              <img
                src={ATTACHED_ASSETS.hero}
                alt="Burnstore campaign"
                referrerPolicy="no-referrer"
                className="w-full h-48 object-cover bg-[#0c0c0d]"
              />
              <h3 className="font-ui uppercase text-2xl">From the page to the pit</h3>
              <p className="text-sm text-[#2c2c2a] leading-relaxed">
                A verse often starts on the back page of a notebook. A few months later, a room
                full of strangers knows every word.
              </p>
              <p className="text-sm text-[#2c2c2a] leading-relaxed">
                Burnstore makes things for both ends of that journey. A spiral book that lies flat
                on a studio desk. A loose 240 GSM tee for the front row. A tote for digging through
                records.
              </p>
              <p className="text-sm text-[#2c2c2a] leading-relaxed">
                Each drop is a short run for the Desi Hip-Hop community. When the last piece goes,
                the next design takes its place.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('All');
                  onClose();
                }}
                className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
              >
                Shop the drop
              </button>
            </div>
          )}

          {screen.type === 'shipping' && (
            <div className="space-y-4 text-sm text-[#2c2c2a] leading-relaxed">
              <div>
                <h3 className="font-ui uppercase text-lg text-[#0b0b0c] mb-1">India delivery</h3>
                <p>
                  Standard shipping is ₹69, or free when you spend ₹999 or more. Cash on Delivery
                  and UPI/Card via Razorpay are supported across Indian PIN codes.
                </p>
              </div>
              <div>
                <h3 className="font-ui uppercase text-lg text-[#0b0b0c] mb-1">
                  Print-on-demand &amp; returns
                </h3>
                <p>
                  Review the garment measurements in inches before ordering. Size exchanges depend
                  on drop availability.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChangeScreen({ type: 'orders' })}
                className="underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b] cursor-pointer"
              >
                View My orders
              </button>
            </div>
          )}

          {screen.type === 'account' && (
            <div className="space-y-5">
              {user ? (
                <>
                  <div className="bg-[#eceae4] p-4 border border-[#d4d1c9] space-y-1">
                    <div className="font-ui uppercase text-lg">{user.displayName || 'DHH Member'}</div>
                    <div className="text-xs text-[#585855]">{user.email}</div>
                    {isAdmin && (
                      <div className="text-xs font-semibold text-[#c7190b] pt-1">
                        Store Admin Account
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => onChangeScreen({ type: 'orders' })}
                      className="w-full font-ui uppercase bg-[#0b0b0c] text-white py-3 px-5 text-sm tracking-wider cursor-pointer"
                    >
                      My orders ({userOrders.length})
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onChangeScreen({ type: 'admin', tab: 'orders' })}
                        className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3 px-5 text-sm tracking-wider cursor-pointer"
                      >
                        Manage store
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void onSignOut()}
                      className="w-full font-ui uppercase border border-[#aba8a0] hover:border-[#0b0b0c] py-3 px-5 text-sm tracking-wider cursor-pointer"
                    >
                      Sign out
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-[#585855]">
                    Sign in with Google to save your wishlist, check out faster with saved Indian
                    delivery details, and track orders.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white py-3.5 px-6 text-base tracking-wider cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          )}

          {screen.type === 'admin' && isAdmin && (
            <AdminConsoleView
              activeTab={screen.tab}
              onChangeTab={(tab) => onChangeScreen({ type: 'admin', tab })}
              products={products}
              categories={categories}
              orders={allOrders}
              storeConfig={storeConfig}
              onNotify={onNotify}
            />
          )}

          {screen.type === 'menu' && (
            <div className="space-y-4">
              {['All', ...categories].map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    onSelectCategory(category);
                    onClose();
                  }}
                  className="block w-full text-left font-ui uppercase text-2xl hover:text-[#fa291b] cursor-pointer"
                >
                  {category === 'All' ? 'Shop all' : category}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onChangeScreen({ type: 'story' })}
                className="block w-full text-left font-ui uppercase text-2xl hover:text-[#fa291b] cursor-pointer"
              >
                Our Story
              </button>
              <button
                type="button"
                onClick={() => onChangeScreen({ type: 'orders' })}
                className="block w-full text-left font-ui uppercase text-2xl hover:text-[#fa291b] cursor-pointer"
              >
                My orders
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onChangeScreen({ type: 'admin', tab: 'orders' })}
                  className="block w-full text-left font-ui uppercase text-2xl text-[#fa291b] cursor-pointer"
                >
                  Manage store
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
