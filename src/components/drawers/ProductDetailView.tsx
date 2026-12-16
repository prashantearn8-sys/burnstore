import { useEffect, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { formatINR } from '../../data/defaultCatalog';
import type { Product } from '../../types/store';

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
  const variantKeys = Object.keys(product.variants);
  const isSingleVariant = variantKeys.length === 1 && variantKeys[0] === 'One size';
  const [selectedSize, setSelectedSize] = useState<string | null>(
    isSingleVariant ? 'One size' : null,
  );
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setSelectedSize(isSingleVariant ? 'One size' : null);
    setShowGuide(false);
  }, [product.id, isSingleVariant]);

  const availableCount = selectedSize
    ? (product.variants[selectedSize] ?? 0)
    : Object.values(product.variants).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="relative bg-[#cfcdc7] overflow-hidden">
        <img
          src={product.imageUrl}
          alt={`${product.color} ${product.name}`}
          referrerPolicy="no-referrer"
          className="w-full max-h-[38vh] object-contain mx-auto"
        />
        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={isSaved}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#f7f6f2] flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${isSaved ? 'fill-[#fa291b] text-[#fa291b]' : 'text-[#0b0b0c]'}`}
          />
        </button>
      </div>

      <div>
        <div className="text-xs font-ui uppercase tracking-wider text-[#585855]">
          {product.dropLabel} · {product.category}
        </div>
        <h3 className="font-ui uppercase text-2xl mt-1 text-[#0b0b0c]">{product.name}</h3>
        <div className="flex items-baseline justify-between mt-2">
          <span className="text-xl font-bold tabular-nums text-[#0b0b0c]">
            {formatINR(product.price)}
          </span>
          <span className="text-sm text-[#585855]">{product.color}</span>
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
