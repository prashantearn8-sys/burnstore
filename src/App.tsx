import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ContactPage } from './components/ContactPage';
import { CultureTicker } from './components/CultureTicker';
import { DrawerShell } from './components/DrawerShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { PolicyPage, type PolicyKind } from './components/PolicyPage';
import { ProductGrid } from './components/ProductGrid';
import { ProductPage } from './components/ProductPage';
import {
  ADMIN_EMAIL,
  DEFAULT_STORE_CONFIG,
  ORDER_STATUS_LABELS,
  findProductBySlugOrId,
  getProductSlug,
  getStoreCategories,
  getTotalStock,
} from './data/defaultCatalog';
import { auth, googleProvider } from './lib/firebase';
import {
  ensureUserProfile,
  fetchServerStatus,
  readGuestOrders,
  saveUserWishlist,
  subscribeAllOrders,
  subscribeCoupons,
  subscribeProducts,
  subscribeStoreConfig,
  subscribeUserOrders,
  subscribeUserProfile,
  verifyOrderPayment,
} from './lib/storeService';
import type {
  CartItem,
  Coupon,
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

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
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
  const [guestOrders, setGuestOrders] = useState<Order[]>(() => readGuestOrders());
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);

  const [activeCategory, setActiveCategory] = useState<'All' | Product['category']>('All');
  const [bag, setBag] = useState<CartItem[]>(() => readLocalJson<CartItem[]>('burnbag', []));
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [wishlist, setWishlist] = useState<string[]>(() => readLocalJson<string[]>('burnsaved', []));
  const [screen, setScreen] = useState<DrawerScreen>(null);
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [toast, setToast] = useState('');

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 4800);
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

  const ensuredUidsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && !ensuredUidsRef.current.has(nextUser.uid)) {
        ensuredUidsRef.current.add(nextUser.uid);
        void ensureUserProfile(
          nextUser.uid,
          nextUser.displayName || '',
          nextUser.email || '',
          readLocalJson<string[]>('burnsaved', []),
        );
      } else if (!nextUser) {
        setUserProfile(null);
        setUserOrders([]);
        setAllOrders([]);
        setCoupons([]);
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

  const userUid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !userUid) return;
    const unsubProfile = subscribeUserProfile(userUid, (prof) => {
      setUserProfile(prof);
      if (prof?.wishlist) {
        setWishlist((prev) => Array.from(new Set([...prev, ...prof.wishlist])));
      }
    });
    const unsubOrders = subscribeUserOrders(userUid, setUserOrders);
    return () => {
      unsubProfile();
      unsubOrders();
    };
  }, [authReady, userUid]);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    const unsubOrders = subscribeAllOrders(setAllOrders);
    const unsubCoupons = subscribeCoupons(setCoupons);
    return () => {
      unsubOrders();
      unsubCoupons();
    };
  }, [authReady, isAdmin]);

  // Verify Razorpay callback return (?payment=<orderId>) for both signed-in and guest orders
  useEffect(() => {
    if (!authReady) return;
    const params = new URLSearchParams(window.location.search);
    const pendingOrderId = params.get('payment');
    if (!pendingOrderId) return;

    const candidateList = user ? userOrders : guestOrders;
    const target = candidateList.find((o) => o.id === pendingOrderId);
    if (!target) return;

    window.history.replaceState(null, '', '/');
    if (target.status === 'awaiting_payment') {
      void verifyOrderPayment(target)
        .then((status) => {
          if (!user) {
            setGuestOrders(readGuestOrders());
          }
          notify(`Payment check: ${ORDER_STATUS_LABELS[status]}`);
          setScreen({ type: 'orders' });
        })
        .catch((err) => notify(err instanceof Error ? err.message : 'Payment check failed.'));
    }
  }, [authReady, user, userOrders, guestOrders, notify]);

  async function handleSignIn() {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in with Google.');
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        notify(
          `Add "${window.location.hostname}" to Firebase Auth Authorized Domains. You can check out as guest right now.`,
        );
        return;
      }
      if (code === 'auth/too-many-requests' || /rate exceeded|too many/i.test(msg)) {
        notify('Too many sign-in attempts right now. Wait a moment or check out as guest.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        notify('Sign-in popup was blocked by your browser. Allow popups or check out as guest.');
        return;
      }
      notify(msg);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setScreen(null);
    notify('Signed out.');
  }

  useEffect(() => {
    function handlePopState() {
      setPathname(window.location.pathname || '/');
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setPathname(nextPath);
    setScreen(null);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, []);

  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const isContactPage = normalizedPath === '/contact';
  const policyKind: PolicyKind | null =
    normalizedPath === '/privacy-policy'
      ? 'privacy'
      : normalizedPath === '/terms'
        ? 'terms'
        : normalizedPath === '/refund-policy'
          ? 'refund'
          : normalizedPath === '/shipping-policy'
            ? 'shipping'
            : null;
  const productMatch = normalizedPath.match(/^\/product\/([^/]+)$/);
  const activeProductParam = productMatch ? decodeURIComponent(productMatch[1]) : null;
  const activeProduct = activeProductParam
    ? findProductBySlugOrId(products, activeProductParam)
    : undefined;
  const isStoreHome = !isContactPage && !policyKind && !activeProductParam;

  // Dynamic route SEO metadata, canonical URL, and Product JSON-LD
  useEffect(() => {
    let title = 'Burnstore — Desi Hip-Hop Streetwear & Accessories';
    let description =
      'Shop Burnstore Drop 001. Limited-run oversized tees, lyric notebooks, and accessories for the Desi Hip-Hop scene.';

    if (isContactPage) {
      title = 'Contact Us — Burnstore';
      description =
        'Reach Burnstore India for order support, sizing help, or collaborations via burnster1826@gmail.com, 9411514418, or @burnstore.in.';
    } else if (policyKind === 'privacy') {
      title = 'Privacy Policy — Burnstore';
      description = 'How Burnstore India collects, uses, and protects your order and delivery details.';
    } else if (policyKind === 'terms') {
      title = 'Terms & Conditions — Burnstore';
      description = 'Storefront, pricing, payment, and drop fulfillment terms for Burnstore India.';
    } else if (policyKind === 'shipping') {
      title = 'Shipping Policy — Burnstore';
      description =
        'India-wide shipping rates (₹69 standard, free above ₹999), processing timelines, and tracking for Burnstore.';
    } else if (policyKind === 'refund') {
      title = 'Refund & Cancellation Policy — Burnstore';
      description =
        'Order cancellation, 7-day defect replacement, size exchange, and refund terms for Burnstore India.';
    } else if (activeProduct) {
      title = `${activeProduct.name} — Burnstore`;
      description = `${activeProduct.description.slice(0, 150)}`;
    } else if (activeProductParam) {
      title = 'Product — Burnstore';
    }

    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', `${window.location.origin}${normalizedPath}`);

    const ldId = 'burnstore-product-jsonld';
    const existingLd = document.getElementById(ldId);
    if (activeProduct) {
      const ldScript = existingLd || document.createElement('script');
      ldScript.id = ldId;
      ldScript.setAttribute('type', 'application/ld+json');
      ldScript.textContent = JSON.stringify({
        '@context': 'https://schema.org/',
        '@type': 'Product',
        name: activeProduct.name,
        description: activeProduct.description,
        category: activeProduct.category,
        brand: {
          '@type': 'Brand',
          name: 'Burnstore',
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: activeProduct.price,
          availability:
            getTotalStock(activeProduct) > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          url: window.location.href,
        },
      });
      if (!existingLd) {
        document.head.appendChild(ldScript);
      }
    } else if (existingLd) {
      existingLd.remove();
    }
  }, [normalizedPath, isContactPage, policyKind, activeProduct, activeProductParam]);

  function openProductPage(productId: string) {
    const prod = products.find((p) => p.id === productId);
    const slug = prod ? getProductSlug(prod, products) : productId;
    navigateTo(`/product/${encodeURIComponent(slug)}`);
  }

  function handleSelectCategory(cat: 'All' | Product['category']) {
    setActiveCategory(cat);
    if (!isStoreHome) {
      window.history.pushState(null, '', '/');
      setPathname('/');
      setTimeout(() => {
        document.getElementById('drop')?.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        });
      }, 40);
      return;
    }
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
  const displayedOrders = user ? userOrders : guestOrders;

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#f7f6f2] text-[#0b0b0c] overflow-x-clip">
        <Header
          categories={categories}
          activeCategory={activeCategory}
          isStoreHome={isStoreHome}
          isContactPage={isContactPage}
          onGoHome={() => navigateTo('/')}
          onSelectCategory={handleSelectCategory}
          onOpenStory={() => setScreen({ type: 'story' })}
          onOpenContact={() => navigateTo('/contact')}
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
          {isContactPage ? (
            <ContactPage
              onBackToStore={() => navigateTo('/')}
              onOpenShipping={() => navigateTo('/shipping-policy')}
              onOpenOrders={() => setScreen({ type: 'orders' })}
            />
          ) : policyKind ? (
            <PolicyPage
              kind={policyKind}
              onBackToStore={() => navigateTo('/')}
              onNavigate={navigateTo}
            />
          ) : activeProductParam ? (
            <ProductPage
              product={activeProduct}
              otherProducts={products.filter(
                (p) => p.active !== false && p.id !== activeProduct?.id,
              )}
              loading={productsLoading}
              isSaved={activeProduct ? wishlist.includes(activeProduct.id) : false}
              onBackToStore={() => navigateTo('/')}
              onOpenProduct={openProductPage}
              onToggleWishlist={handleToggleWishlist}
              onAddToBag={handleAddToBag}
              onNotify={notify}
            />
          ) : (
            <>
              <Hero onShopDrop={() => handleSelectCategory('All')} />

              <CultureTicker />

              <ProductGrid
                products={products}
                categories={categories}
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
                wishlist={wishlist}
                onToggleWishlist={handleToggleWishlist}
                onOpenProduct={openProductPage}
                isAdmin={isAdmin}
                onOpenAdminCatalog={() => setScreen({ type: 'admin', tab: 'catalog' })}
                loading={productsLoading}
              />
            </>
          )}
        </main>

        <Footer
          onGoHome={() => navigateTo('/')}
          onOpenStory={() => setScreen({ type: 'story' })}
          onOpenShipping={() => navigateTo('/shipping-policy')}
          onOpenContact={() => navigateTo('/contact')}
          onOpenOrders={() => setScreen({ type: 'orders' })}
          onOpenAdmin={() => setScreen({ type: 'admin', tab: 'orders' })}
          onNavigate={navigateTo}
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
          userOrders={displayedOrders}
          allOrders={allOrders}
          coupons={coupons}
          appliedCoupon={appliedCoupon}
          onApplyCoupon={setAppliedCoupon}
          onToggleWishlist={handleToggleWishlist}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearBag={() => {
            setBag([]);
            setAppliedCoupon(null);
          }}
          onSelectCategory={handleSelectCategory}
          onOpenProduct={openProductPage}
          onOpenContact={() => navigateTo('/contact')}
          onNavigate={navigateTo}
          onGuestOrderPlaced={(order) =>
            setGuestOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)].slice(0, 25))
          }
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
