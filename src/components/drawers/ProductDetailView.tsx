import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, ShoppingBag } from 'lucide-react';
import { formatINR } from '../../data/defaultCatalog';
import type { Product } from '../../types/store';
import { ProductImage } from '../ProductImage';

interface ProductDetailViewProps {
  product: Product;
  isSaved: boolean;
  onToggleWishlist: (id: string) => void;
  onAddToBag: (productId: string, size: string) => void;
}

export function ProductDetailView({
  product,
  isSaved,
  onToggleWishlist,
  onAddToBag,
}: ProductDetailViewProps) {
  const images =
    product.imageUrls && product.imageUrls.length > 0 ? product.imageUrls : [product.imageUrl];
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const variantKeys = Object.keys(product.variants);
  const isSingleVariant = variantKeys.length === 1 && variantKeys[0] === 'One size';
  const [selectedSize, setSelectedSize] = useState<string | null>(
    isSingleVariant ? 'One size' : null,
  );
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setSelectedSize(isSingleVariant ? 'One size' : null);
    setShowGuide(false);
  }, [product.id, isSingleVariant]);

  const safeIdx = Math.min(activeImageIdx, Math.max(0, images.length - 1));
  const activeSrc = images[safeIdx] || product.imageUrl;

  const availableCount = selectedSize
    ? (product.variants[selectedSize] ?? 0)
    : Object.values(product.variants).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <div className="relative bg-[#cfcdc7] overflow-hidden">
          <ProductImage
            src={activeSrc}
            alt={product.color ? `${product.color} ${product.name}` : product.name}
            className="w-full max-h-[38vh] object-contain mx-auto"
          />
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            aria-pressed={isSaved}
            className="absolute top-3 right-3 w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#f7f6f2] flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${isSaved ? 'fill-[#fa291b] text-[#fa291b]' : 'text-[#0b0b0c]'}`}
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
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0b0b0c]/80 text-white flex items-center justify-center hover:bg-[#0b0b0c] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0b0b0c]/80 text-white flex items-center justify-center hover:bg-[#0b0b0c] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="tabular-nums absolute bottom-2.5 right-3 bg-[#0b0b0c]/80 text-white text-xs px-2 py-0.5">
                {safeIdx + 1} / {images.length}
              </span>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                aria-label={`View photo ${idx + 1}`}
                className={`w-14 h-14 shrink-0 overflow-hidden bg-[#cfcdc7] border-2 transition-colors cursor-pointer ${
                  idx === safeIdx ? 'border-[#0b0b0c]' : 'border-transparent opacity-70 hover:opacity-100'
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

      <div>
        <div className="text-xs font-ui uppercase tracking-wider text-[#585855]">
          {product.category}
        </div>
        <h3 className="font-ui uppercase text-2xl mt-1 text-[#0b0b0c]">{product.name}</h3>
        <div className="flex items-baseline justify-between mt-2">
          <span className="text-xl font-bold tabular-nums text-[#0b0b0c]">
            {formatINR(product.price)}
          </span>
          {product.color && <span className="text-sm text-[#585855]">{product.color}</span>}
        </div>
      </div>

      <p className="text-sm text-[#2c2c2a] leading-relaxed">{product.description}</p>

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
            <div className="bg-[#eceae4] p-3 border border-[#d4d1c9] text-xs overflow-x-auto">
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
                  className={`font-ui uppercase text-sm min-w-[52px] min-h-[44px] px-3 py-2.5 border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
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
        {availableCount > 0
          ? `${availableCount} left in this drop`
          : 'Sold out'}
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
        className="w-full font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] disabled:opacity-45 disabled:cursor-not-allowed text-white py-3.5 px-6 text-base tracking-wider inline-flex items-center justify-center gap-3 transition-colors cursor-pointer"
      >
        <span>Add to bag</span>
        <ShoppingBag className="w-5 h-5" />
      </button>

      <p className="text-xs text-[#585855]">
        Free shipping on orders of ₹999 or more across India.
      </p>
    </div>
  );
}
