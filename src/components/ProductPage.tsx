import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, Share2, ShoppingBag } from 'lucide-react';
import { formatINR, getTotalStock } from '../data/defaultCatalog';
import type { Product } from '../types/store';
import { ProductImage } from './ProductImage';

interface ProductPageProps {
  product: Product | undefined;
  otherProducts: Product[];
  loading: boolean;
  isSaved: boolean;
  onBackToStore: () => void;
  onOpenProduct: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToBag: (productId: string, size: string) => void;
  onNotify: (msg: string) => void;
}

export function ProductPage({
  product,
  otherProducts,
  loading,
  isSaved,
  onBackToStore,
  onOpenProduct,
  onToggleWishlist,
  onAddToBag,
  onNotify,
}: ProductPageProps) {
  const images =
    product && product.imageUrls && product.imageUrls.length > 0
      ? product.imageUrls
      : product?.imageUrl
        ? [product.imageUrl]
        : [];

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const variantKeys = product ? Object.keys(product.variants) : [];
  const isSingleVariant = variantKeys.length === 1 && variantKeys[0] === 'One size';
  const [selectedSize, setSelectedSize] = useState<string | null>(
    isSingleVariant ? 'One size' : null,
  );
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedSize(isSingleVariant ? 'One size' : null);
    setShowGuide(false);
  }, [product?.id, isSingleVariant]);

  if (loading && !product) {
    return (
      <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 animate-pulse">
          <div className="lg:col-span-7 aspect-square bg-[#dfddd6]" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-4 w-24 bg-[#dfddd6]" />
            <div className="h-10 w-3/4 bg-[#dfddd6]" />
            <div className="h-6 w-28 bg-[#dfddd6]" />
            <div className="h-24 w-full bg-[#dfddd6]" />
            <div className="h-12 w-full bg-[#dfddd6]" />
          </div>
        </div>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
        <div className="bg-[#eceae4] border border-[#d4d1c9] py-12 px-6 text-center space-y-4 max-w-xl mx-auto">
          <h1 className="font-display uppercase text-3xl text-[#0b0b0c]">Product not found</h1>
          <p className="text-sm text-[#585855]">
            This piece may have sold out or been removed from the current drop.
          </p>
          <button
            type="button"
            onClick={onBackToStore}
            className="font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white px-6 py-3 text-sm tracking-wider cursor-pointer"
          >
            Back to store
          </button>
        </div>
      </section>
    );
  }

  const safeIdx = Math.min(activeImageIdx, Math.max(0, images.length - 1));
  const activeSrc = images[safeIdx] || product.imageUrl;
  const availableCount = selectedSize
    ? (product.variants[selectedSize] ?? 0)
    : Object.values(product.variants).reduce((a, b) => a + b, 0);

  return (
    <section className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 md:py-14">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 font-ui uppercase text-xs sm:text-sm tracking-wider text-[#585855] hover:text-[#fa291b] transition-colors cursor-pointer mb-5 sm:mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to store</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-9 lg:gap-12 items-start">
        {/* Product Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative bg-[#cfcdc7] aspect-square sm:aspect-[4/3] lg:aspect-square overflow-hidden">
            <ProductImage
              src={activeSrc}
              alt={product.color ? `${product.color} ${product.name}` : product.name}
              className="w-full h-full object-contain"
            />

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
              aria-pressed={isSaved}
              className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-[#f7f6f2] flex items-center justify-center hover:scale-110 transition-transform cursor-pointer shadow-sm"
            >
              <Heart
                className={`w-4 h-4 ${
                  isSaved ? 'fill-[#fa291b] text-[#fa291b]' : 'text-[#0b0b0c]'
                }`}
              />
            </button>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous image"
                  onClick={() =>
                    setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0b0b0c]/80 text-white flex items-center justify-center hover:bg-[#0b0b0c] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next image"
                  onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#0b0b0c]/80 text-white flex items-center justify-center hover:bg-[#0b0b0c] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <span className="tabular-nums absolute bottom-3 right-3.5 bg-[#0b0b0c]/85 text-white text-xs px-2.5 py-1">
                  {safeIdx + 1} / {images.length}
                </span>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View photo ${idx + 1}`}
                  className={`w-16 h-16 sm:w-20 sm:h-20 shrink-0 overflow-hidden bg-[#cfcdc7] border-2 transition-colors cursor-pointer ${
                    idx === safeIdx
                      ? 'border-[#0b0b0c]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductImage
                    src={src}
                    alt={`${product.name} photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info & Purchase */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-28">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-ui uppercase tracking-wider text-[#585855]">
                {product.category}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const shareUrl = window.location.href;
                  if (navigator.share) {
                    try {
                      await navigator.share({
                        title: `${product.name} — Burnstore`,
                        text: product.description,
                        url: shareUrl,
                      });
                      return;
                    } catch (err) {
                      if (err instanceof Error && err.name === 'AbortError') return;
                    }
                  }
                  try {
                    await navigator.clipboard.writeText(shareUrl);
                    onNotify('Product link copied.');
                  } catch {
                    onNotify('Copy the page URL from your browser address bar to share.');
                  }
                }}
                aria-label="Share product link"
                className="inline-flex items-center gap-1.5 font-ui uppercase text-xs tracking-wider text-[#585855] hover:text-[#fa291b] transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
            <h1 className="font-display uppercase text-3xl sm:text-4xl md:text-5xl leading-[0.98] mt-1.5 text-[#0b0b0c]">
              {product.name}
            </h1>
            <div className="flex items-baseline justify-between gap-4 mt-3 pb-4 border-b border-[#cccac2]">
              <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
                <span className="text-2xl sm:text-3xl font-bold text-[#0b0b0c]">
                  {formatINR(product.price)}
                </span>
                {typeof product.originalPrice === 'number' &&
                  product.originalPrice > product.price && (
                    <>
                      <span className="text-base sm:text-lg text-[#585855] line-through">
                        {formatINR(product.originalPrice)}
                      </span>
                      <span className="font-ui uppercase text-xs bg-[#fa291b] text-white px-2 py-0.5 tracking-wider">
                        {Math.round(
                          ((product.originalPrice - product.price) / product.originalPrice) * 100,
                        )}
                        % OFF
                      </span>
                    </>
                  )}
              </div>
              {product.color && <span className="text-sm text-[#585855]">{product.color}</span>}
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#2c2c2a] leading-relaxed">
            {product.description}
          </p>

          {!isSingleVariant && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0b0b0c]">Select size</span>
                <button
                  type="button"
                  onClick={() => setShowGuide((v) => !v)}
                  className="text-sm underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b] cursor-pointer"
                >
                  {showGuide ? 'Hide size guide' : 'Size guide'}
                </button>
              </div>

              {showGuide && (
                <div className="bg-[#eceae4] p-3.5 border border-[#d4d1c9] text-xs overflow-x-auto">
                  <table className="w-full min-w-[260px] text-center border-collapse tabular-nums">
                    <thead>
                      <tr className="border-b border-[#c4c1b8]">
                        <th className="py-1.5 text-left font-semibold">Size</th>
                        <th className="py-1.5">S</th>
                        <th className="py-1.5">M</th>
                        <th className="py-1.5">L</th>
                        <th className="py-1.5">XL</th>
                        <th className="py-1.5">XXL</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-[#d8d5cd]">
                        <td className="py-1.5 text-left">Chest (in)</td>
                        <td>40</td>
                        <td>42</td>
                        <td>44</td>
                        <td>46</td>
                        <td>48</td>
                      </tr>
                      <tr>
                        <td className="py-1.5 text-left">Length (in)</td>
                        <td>27</td>
                        <td>28</td>
                        <td>29</td>
                        <td>30</td>
                        <td>31</td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="mt-2 text-[#585855]">
                    Garment measurements. Compare with your favourite oversized tee.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {variantKeys.map((size) => {
                  const qty = product.variants[size] ?? 0;
                  const selected = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={qty === 0}
                      aria-pressed={selected}
                      onClick={() => setSelectedSize(size)}
                      className={`font-ui uppercase text-sm min-w-[54px] min-h-[46px] px-3.5 py-2.5 border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        selected
                          ? 'bg-[#0b0b0c] text-white border-[#0b0b0c]'
                          : 'bg-transparent text-[#0b0b0c] border-[#aba8a0] hover:border-[#0b0b0c]'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p
            className={`text-sm font-medium ${
              availableCount > 0 && availableCount <= 5 ? 'text-[#c7190b]' : 'text-[#585855]'
            }`}
          >
            {availableCount > 0 ? `${availableCount} left in this drop` : 'Sold out'}
          </p>

          <button
            type="button"
            disabled={availableCount === 0}
            onClick={() => {
              if (!selectedSize) {
                onAddToBag(product.id, '');
                return;
              }
              onAddToBag(product.id, selectedSize);
            }}
            className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] disabled:opacity-45 disabled:cursor-not-allowed text-white py-4 px-6 text-base tracking-wider inline-flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            <span>Add to bag</span>
            <ShoppingBag className="w-5 h-5" />
          </button>

          <div className="bg-[#eceae4] border border-[#d4d1c9] p-3.5 text-xs text-[#2c2c2a] space-y-1">
            <p className="font-semibold">India-wide shipping</p>
            <p className="text-[#585855]">
              Free shipping on orders of ₹999 or more across India. Prepaid UPI, Cards, and
              Netbanking accepted via Razorpay.
            </p>
          </div>
        </div>
      </div>

      {otherProducts.length > 0 && (
        <div className="mt-14 sm:mt-18 pt-10 border-t border-[#cccac2]">
          <h2 className="font-display uppercase text-2xl sm:text-3xl text-[#0b0b0c] mb-6">
            More from this drop
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-5">
            {otherProducts.slice(0, 4).map((item) => {
              const itemStock = getTotalStock(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenProduct(item.id)}
                  className="group text-left flex flex-col cursor-pointer"
                >
                  <div className="relative aspect-square overflow-hidden bg-[#cfcdc7]">
                    <ProductImage
                      src={item.imageUrl}
                      alt={item.color ? `${item.color} ${item.name}` : item.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    {itemStock === 0 && (
                      <span className="absolute top-2.5 left-2.5 bg-[#0b0b0c] text-white font-ui uppercase text-[11px] px-2 py-0.5 tracking-wider">
                        Sold out
                      </span>
                    )}
                  </div>
                  <div className="mt-3 space-y-0.5">
                    <div className="font-ui uppercase text-sm sm:text-base text-[#0b0b0c] truncate">
                      {item.name}
                    </div>
                    <div className="flex items-baseline gap-1.5 text-xs sm:text-sm tabular-nums">
                      <span className="font-bold text-[#0b0b0c]">{formatINR(item.price)}</span>
                      {typeof item.originalPrice === 'number' &&
                        item.originalPrice > item.price && (
                          <span className="text-xs text-[#585855] line-through">
                            {formatINR(item.originalPrice)}
                          </span>
                        )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
