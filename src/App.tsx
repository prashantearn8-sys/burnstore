import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { CultureTicker } from './components/CultureTicker';
import { DrawerShell } from './components/DrawerShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { ProductGrid } from './components/ProductGrid';
import {
  ADMIN_EMAIL,
  DEFAULT_STORE_CONFIG,
  ORDER_STATUS_LABELS,
  getStoreCategories,
} from './data/defaultCatalog';
import { auth, googleProvider } from './lib/firebase';
import {
  ensureUserProfile,
  fetchServerStatus,
  saveUserWishlist,
  subscribeAllOrders,
  subscribeProducts,
  subscribeStoreConfig,
  subscribeUserOrders,
  subscribeUserProfile,
  verifyOrderPayment,
} from './lib/storeService';
import type {
  CartItem,
  DrawerScreen,
  Order,
  Product,
  ServerConfigStatus,
  StoreConfig,
  UserProfile,
} from './types/store';

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [catalogInFirestore, setCatalogInFirestore] = useState(false);
  const [productsLoading, setProductsLoading] = useState(true);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(DEFAULT_STORE_CONFIG);
  const [serverStatus, setServerStatus] = useState<ServerConfigStatus>({
    razorpayConfigured: false,
    storeMode: 'demo',
    adminApiConfigured: false,
  });

  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);

  const [activeCategory, setActiveCategory] = useState<'All' | Product['category']>('All');
  const [bag, setBag] = useState<CartItem[]>(() => readLocalJson<CartItem[]>('burnbag', []));
  const [wishlist, setWishlist] = useState<string[]>(() => readLocalJson<string[]>('burnsaved', []));
  const [screen, setScreen] = useState<DrawerScreen>(null);
  const [toast, setToast] = useState('');

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 4200);
  }, []);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL,
  );

  useEffect(() => {
    localStorage.setItem('burnbag', JSON.stringify(bag));
  }, [bag]);

  useEffect(() => {
    localStorage.setItem('burnsaved', JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    void fetchServerStatus().then(setServerStatus);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(
          nextUser.uid,
          nextUser.displayName || '',
          nextUser.email || '',
          readLocalJson<string[]>('burnsaved', []),
        );
      } else {
        setUserProfile(null);
        setUserOrders([]);
        setAllOrders([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsubProducts = subscribeProducts((list, fromDb) => {
      setProducts(list);
      setCatalogInFirestore(fromDb);
      setProductsLoading(false);
    });
    const unsubConfig = subscribeStoreConfig(setStoreConfig);
    return () => {
      unsubProducts();
      unsubConfig();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubProfile = subscribeUserProfile(user.uid, (prof) => {
      setUserProfile(prof);
      if (prof?.wishlist) {
        setWishlist((prev) => Array.from(new Set([...prev, ...prof.wishlist])));
      }
    });
    const unsubOrders = subscribeUserOrders(user.uid, setUserOrders);
    return () => {
      unsubProfile();
      unsubOrders();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    return subscribeAllOrders(setAllOrders);
  }, [authReady, isAdmin]);

  // Verify Razorpay callback return (?payment=<orderId>)
  useEffect(() => {
    if (!authReady || !user || userOrders.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const pendingOrderId = params.get('payment');
    if (!pendingOrderId) return;

    window.history.replaceState(null, '', '/');
    const target = userOrders.find((o) => o.id === pendingOrderId);
    if (target && target.status === 'awaiting_payment') {
      void verifyOrderPayment(target)
        .then((status) => {
          notify(`Payment check: ${ORDER_STATUS_LABELS[status]}`);
          setScreen({ type: 'orders' });
        })
        .catch((err) => notify(err instanceof Error ? err.message : 'Payment check failed.'));
    }
  }, [authReady, user, userOrders, notify]);

  async function handleSignIn() {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in with Google.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled.');
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setScreen(null);
    notify('Signed out.');
  }

  function handleSelectCategory(cat: 'All' | Product['category']) {
    setActiveCategory(cat);
    const el = document.getElementById('drop');
    el?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  }

  function handleToggleWishlist(productId: string) {
    const next = wishlist.includes(productId)
      ? wishlist.filter((id) => id !== productId)
      : [...wishlist, productId];
    setWishlist(next);
    if (user) {
      void saveUserWishlist(user.uid, next).catch(() => undefined);
    }
  }

  function handleAddToBag(productId: string, size: string) {
    if (!size) {
      notify('Choose your size first.');
      return;
    }
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const stock = product.variants[size] ?? 0;
    const existing = bag.find((item) => item.id === productId && item.size === size);
    const currentQty = existing?.qty ?? 0;
    if (currentQty >= Math.min(10, stock)) {
      notify('You have reached the available quantity for this size.');
      return;
    }
    if (existing) {
      setBag(
        bag.map((item) =>
          item.id === productId && item.size === size
            ? { ...item, qty: item.qty + 1 }
            : item,
        ),
      );
    } else {
      setBag([...bag, { id: productId, size, qty: 1 }]);
    }
    setScreen({ type: 'bag' });
  }

  function handleUpdateQty(index: number, delta: number) {
    setBag((prev) =>
      prev
        .map((item, idx) => (idx === index ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0),
    );
  }

  function handleRemoveItem(index: number) {
    setBag((prev) => prev.filter((_, idx) => idx !== index));
  }

  const categories = getStoreCategories(storeConfig);

  useEffect(() => {
    if (activeCategory !== 'All' && !categories.includes(activeCategory)) {
      setActiveCategory('All');
    }
  }, [activeCategory, categories]);

  const bagCount = bag.reduce((sum, item) => sum + item.qty, 0);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#f7f6f2] text-[#0b0b0c] overflow-x-clip">
        <Header
          categories={categories}
          activeCategory={activeCategory}
          onSelectCategory={handleSelectCategory}
          onOpenStory={() => setScreen({ type: 'story' })}
          onOpenSearch={() => setScreen({ type: 'search' })}
          onOpenWishlist={() => setScreen({ type: 'wishlist' })}
          onOpenBag={() => setScreen({ type: 'bag' })}
          onOpenAccount={() => setScreen({ type: 'account' })}
          onOpenMenu={() => setScreen({ type: 'menu' })}
          bagCount={bagCount}
          hasSavedItems={wishlist.length > 0}
          userDisplayName={user?.displayName || user?.email || null}
        />

        <main className="flex-1">
          <Hero
            dropTitle={storeConfig.dropTitle}
            onShopDrop={() => handleSelectCategory('All')}
          />

          <CultureTicker />

          <ProductGrid
            products={products}
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
            wishlist={wishlist}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(productId) => setScreen({ type: 'product', productId })}
            isAdmin={isAdmin}
            onOpenAdminCatalog={() => setScreen({ type: 'admin', tab: 'catalog' })}
            loading={productsLoading}
          />
        </main>

        <Footer
          onOpenStory={() => setScreen({ type: 'story' })}
          onOpenShipping={() => setScreen({ type: 'shipping' })}
          onOpenOrders={() => setScreen({ type: 'orders' })}
          onOpenAdmin={() => setScreen({ type: 'admin', tab: 'orders' })}
          isAdmin={isAdmin}
        />

        <DrawerShell
          screen={screen}
          onClose={() => setScreen(null)}
          onChangeScreen={setScreen}
          products={products}
          categories={categories}
          catalogInFirestore={catalogInFirestore}
          storeConfig={storeConfig}
          serverStatus={serverStatus}
          bag={bag}
          wishlist={wishlist}
          user={user}
          isAdmin={isAdmin}
          userProfile={userProfile}
          userOrders={userOrders}
          allOrders={allOrders}
          onToggleWishlist={handleToggleWishlist}
          onAddToBag={handleAddToBag}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearBag={() => setBag([])}
          onSelectCategory={handleSelectCategory}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onNotify={notify}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="animate-toast-pop fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[#141414] text-white text-sm px-5 py-3 shadow-lg max-w-[90vw]"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
