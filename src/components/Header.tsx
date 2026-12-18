import { Heart, Menu, Search, ShoppingBag, User } from 'lucide-react';
import type { Product } from '../types/store';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  categories: string[];
  activeCategory: 'All' | Product['category'];
  isStoreHome: boolean;
  isContactPage: boolean;
  onGoHome: () => void;
  onSelectCategory: (cat: 'All' | Product['category']) => void;
  onOpenStory: () => void;
  onOpenContact: () => void;
  onOpenSearch: () => void;
  onOpenWishlist: () => void;
  onOpenBag: () => void;
  onOpenAccount: () => void;
  onOpenMenu: () => void;
  bagCount: number;
  hasSavedItems: boolean;
  userDisplayName: string | null;
}

export function Header({
  categories,
  activeCategory,
  isStoreHome,
  isContactPage,
  onGoHome,
  onSelectCategory,
  onOpenStory,
  onOpenContact,
  onOpenSearch,
  onOpenWishlist,
  onOpenBag,
  onOpenAccount,
  onOpenMenu,
  bagCount,
  hasSavedItems,
  userDisplayName,
}: HeaderProps) {
  const navCategories = ['All', ...categories];

  return (
    <header className="bg-[#090909] text-white border-b border-white/15 sticky top-0 z-30">
      <div className="w-full px-4 sm:px-6 lg:px-10 h-16 sm:h-[74px] lg:h-[82px] flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open menu"
            className="lg:hidden w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center hover:text-[#fa291b] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="/"
            aria-label="Burnstore home"
            onClick={(e) => {
              e.preventDefault();
              onGoHome();
            }}
            className="inline-flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-[#fa291b]"
          >
            <BrandLogo size="header" />
          </a>
        </div>

        <nav
          aria-label="Main navigation"
          className="hidden lg:flex items-center gap-5 xl:gap-9 min-w-0 overflow-x-auto"
        >
          {navCategories.map((category) => {
            const isActive = isStoreHome && activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                className={`relative py-1 font-ui uppercase text-sm xl:text-base whitespace-nowrap shrink-0 transition-colors cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[2px] after:bg-[#fa291b] after:origin-left after:transition-transform after:duration-200 ${
                  isActive
                    ? 'text-[#fa291b] after:scale-x-100'
                    : 'text-white hover:text-[#fa291b] after:scale-x-0 hover:after:scale-x-100'
                }`}
              >
                {category === 'All' ? 'Shop all' : category}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenStory}
            className="relative py-1 font-ui uppercase text-sm xl:text-base whitespace-nowrap shrink-0 text-white hover:text-[#fa291b] transition-colors cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[2px] after:bg-[#fa291b] after:origin-left after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:duration-200"
          >
            Our Story
          </button>
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onOpenContact();
            }}
            className={`relative py-1 font-ui uppercase text-sm xl:text-base whitespace-nowrap shrink-0 transition-colors cursor-pointer after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[2px] after:bg-[#fa291b] after:origin-left after:transition-transform after:duration-200 ${
              isContactPage
                ? 'text-[#fa291b] after:scale-x-100'
                : 'text-white hover:text-[#fa291b] after:scale-x-0 hover:after:scale-x-100'
            }`}
          >
            Contact
          </a>
        </nav>

        <div className="flex items-center gap-0.5 sm:gap-2 lg:gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search products"
            className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center hover:text-[#fa291b] active:scale-95 transition-[color,transform] duration-150 cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label="Wishlist"
            className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center hover:text-[#fa291b] active:scale-95 transition-[color,transform] duration-150 cursor-pointer"
          >
            <Heart className="w-5 h-5" />
            {hasSavedItems && (
              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#fa291b]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            aria-label={userDisplayName ? `Account (${userDisplayName})` : 'Sign in'}
            className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center hover:text-[#fa291b] active:scale-95 transition-[color,transform] duration-150 cursor-pointer"
          >
            <User className="w-5 h-5" />
            {userDisplayName && (
              <span
                aria-hidden="true"
                className="absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-400"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            aria-label={`Shopping bag (${bagCount} items)`}
            className="relative w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center hover:text-[#fa291b] active:scale-95 transition-[color,transform] duration-150 cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5" />
            <span
              key={bagCount}
              className="animate-bag-bump tabular-nums absolute top-0.5 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#fa291b] text-white text-[11px] font-bold flex items-center justify-center"
            >
              {bagCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
