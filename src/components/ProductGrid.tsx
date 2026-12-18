import { Heart, Plus } from 'lucide-react';
import { formatINR, getTotalStock } from '../data/defaultCatalog';
import type { Product } from '../types/store';
import { ProductImage } from './ProductImage';

interface ProductGridProps {
  products: Product[];
  categories: string[];
  activeCategory: 'All' | Product['category'];
  onSelectCategory: (cat: 'All' | Product['category']) => void;
  wishlist: string[];
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (productId: string) => void;
  isAdmin: boolean;
  onOpenAdminCatalog: () => void;
  loading: boolean;
}

export function ProductGrid({
  products,
  categories,
  activeCategory,
  onSelectCategory,
  wishlist,
  onToggleWishlist,
  onOpenProduct,
  isAdmin,
  onOpenAdminCatalog,
  loading,
}: ProductGridProps) {
  const filterTabs = ['All', ...categories];
  const visibleProducts = products.filter(
    (p) => p.active !== false && (activeCategory === 'All' || p.category === activeCategory),
  );

  return (
    <section id="drop" className="w-full px-4 sm:px-6 lg:px-10 py-8 sm:py-12 md:py-16">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5 mb-7 sm:mb-9 md:mb-10">
        <div className="flex items-center gap-3">
          <h2 className="font-display uppercase text-4xl sm:text-5xl md:text-6xl leading-none text-[#0b0b0c]">
            Latest Drop
          </h2>
          <span aria-hidden="true" className="flex items-center gap-1.5 ml-1">
            <span className="w-1.5 h-7 md:h-10 bg-[#fa291b] -skew-x-12 block" />
            <span className="w-1.5 h-7 md:h-10 bg-[#fa291b] -skew-x-12 block" />
            <span className="w-1.5 h-7 md:h-10 bg-[#fa291b] -skew-x-12 block" />
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Filter products"
          className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap"
        >
          {filterTabs.map((category) => {
            const active = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(category)}
                className={`font-ui uppercase text-xs sm:text-sm md:text-base px-3.5 sm:px-4 py-2 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0b0b0c] text-white border-[#0b0b0c]'
                    : 'bg-transparent text-[#0b0b0c] border-[#c3c1bd] hover:border-[#0b0b0c]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:gap-x-5 md:gap-y-10">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-3 animate-pulse">
              <div className="aspect-square bg-[#dfddd6]" />
              <div className="h-5 bg-[#dfddd6] w-3/4" />
              <div className="h-4 bg-[#dfddd6] w-1/3" />
            </div>
          ))}
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="bg-[#eceae4] border border-[#d4d1c9] py-12 sm:py-14 px-5 sm:px-6 text-center space-y-4">
          <h3 className="font-display uppercase text-2xl md:text-3xl text-[#0b0b0c]">
            {products.length === 0 ? 'Drop inventory coming soon' : `No ${activeCategory} in this drop yet`}
          </h3>
          <p className="text-sm text-[#585855] max-w-md mx-auto leading-relaxed">
            {products.length === 0
              ? 'New Burnstore releases are being loaded. Check back soon for our next limited drop.'
              : 'Select another category to view live drop pieces.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {activeCategory !== 'All' && (
              <button
                type="button"
                onClick={() => onSelectCategory('All')}
                className="font-ui uppercase text-xs md:text-sm border border-[#0b0b0c] px-5 py-2.5 hover:bg-[#0b0b0c] hover:text-white transition-colors cursor-pointer"
              >
                View all categories
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdminCatalog}
                className="font-ui uppercase text-xs md:text-sm bg-[#fa291b] hover:bg-[#c7190b] text-white px-5 py-2.5 tracking-wider transition-colors cursor-pointer"
              >
                Add products in Manage store
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 md:gap-x-5 md:gap-y-10">
          {visibleProducts.map((product, idx) => {
            const totalStock = getTotalStock(product);
            const isLowStock = totalStock > 0 && totalStock <= 8;
            const isSaved = wishlist.includes(product.id);
            const hasDiscount =
              typeof product.originalPrice === 'number' && product.originalPrice > product.price;
            const discountPct = hasDiscount
              ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
              : 0;
            const delayClass =
              idx % 4 === 1
                ? 'delay-75'
                : idx % 4 === 2
                  ? 'delay-150'
                  : idx % 4 === 3
                    ? 'delay-225'
                    : '';

            return (
              <article
                key={`${activeCategory}-${product.id}`}
                className={`animate-card-enter ${delayClass} group relative flex flex-col transition-transform duration-200 ease-out hover:-translate-y-1`}
              >
                <div className="relative aspect-square overflow-hidden bg-[#cfcdc7]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.id)}
                    className="w-full h-full block text-left cursor-pointer"
                  >
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.color ? `${product.color} ${product.name}` : product.name}
                      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.05]"
                    />
                  </button>

                  {totalStock === 0 ? (
                    <span className="absolute top-3 left-3 bg-[#0b0b0c] text-white font-ui uppercase text-xs px-2.5 py-1 tracking-wider">
                      Sold out
                    </span>
                  ) : (
                    <>
                      {hasDiscount && discountPct > 0 && (
                        <span className="tabular-nums absolute top-2.5 left-2.5 sm:top-3 sm:left-3 bg-[#fa291b] text-white font-ui uppercase text-[11px] sm:text-xs px-2 py-0.5 tracking-wider">
                          {discountPct}% OFF
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product.id)}
                        aria-label={`Quick view ${product.name}`}
                        className="absolute right-2.5 bottom-2.5 sm:right-3 sm:bottom-3 w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#0b0b0c] text-white flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-150 cursor-pointer"
                      >
                        <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name}`}
                    aria-pressed={isSaved}
                    className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#f7f6f2] text-[#0b0b0c] flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-150 cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 transition-transform duration-150 ${
                        isSaved ? 'fill-[#fa291b] text-[#fa291b] scale-110' : 'text-[#0b0b0c]'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenProduct(product.id)}
                  className="text-left mt-3.5 space-y-1 cursor-pointer"
                >
                  <h3 className="font-ui uppercase text-sm sm:text-base md:text-xl leading-tight text-[#0b0b0c]">
                    {product.name}
                  </h3>
                  <div className="flex items-center justify-between gap-1.5 text-xs sm:text-sm">
                    <span className="inline-flex items-baseline gap-1.5 tabular-nums">
                      <span className="font-bold text-[#0b0b0c]">
                        {formatINR(product.price)}
                      </span>
                      {hasDiscount && (
                        <span className="text-xs text-[#585855] line-through">
                          {formatINR(product.originalPrice!)}
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-xs ${
                        isLowStock ? 'text-[#c7190b] font-semibold' : 'text-[#585855]'
                      }`}
                    >
                      {totalStock === 0
                        ? 'Out of stock'
                        : isLowStock
                          ? `Only ${totalStock} left`
                          : product.color || ''}
                    </span>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
