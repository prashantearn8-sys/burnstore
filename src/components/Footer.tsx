import { Instagram } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onGoHome: () => void;
  onOpenStory: () => void;
  onOpenShipping: () => void;
  onOpenContact: () => void;
  onOpenOrders: () => void;
  onOpenAdmin: () => void;
  onNavigate: (path: string) => void;
  isAdmin: boolean;
}

export function Footer({
  onGoHome,
  onOpenStory,
  onOpenShipping,
  onOpenContact,
  onOpenOrders,
  onOpenAdmin,
  onNavigate,
  isAdmin,
}: FooterProps) {
  return (
    <footer className="bg-[#090909] text-white border-t border-white/10">
      <div className="w-full px-4 sm:px-6 lg:px-10 py-8 sm:py-10 md:py-12 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
          <div>
            <a
              href="/"
              aria-label="Burnstore home"
              onClick={(e) => {
                e.preventDefault();
                onGoHome();
              }}
              className="inline-flex items-center"
            >
              <BrandLogo size="footer" />
            </a>
            <p className="mt-3 text-sm text-[#c6c6c6]">
              Independent Desi Hip-Hop streetwear &amp; lyricist gear.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              onClick={onOpenStory}
              className="font-ui uppercase text-sm tracking-wider py-1 hover:text-[#fa291b] transition-colors cursor-pointer"
            >
              Our story
            </button>
            <button
              type="button"
              onClick={onOpenShipping}
              className="font-ui uppercase text-sm tracking-wider py-1 hover:text-[#fa291b] transition-colors cursor-pointer"
            >
              Shipping &amp; returns
            </button>
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onOpenContact();
              }}
              className="font-ui uppercase text-sm tracking-wider py-1 hover:text-[#fa291b] transition-colors cursor-pointer"
            >
              Contact
            </a>
            <button
              type="button"
              onClick={onOpenOrders}
              className="font-ui uppercase text-sm tracking-wider py-1 hover:text-[#fa291b] transition-colors cursor-pointer"
            >
              My orders
            </button>
            <a
              href="https://www.instagram.com/burnstore.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 font-ui uppercase text-sm tracking-wider py-1 hover:text-[#fa291b] transition-colors cursor-pointer"
            >
              <Instagram className="w-4 h-4" />
              <span>Instagram</span>
            </a>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="font-ui uppercase text-sm tracking-wider py-1 text-[#fa291b] hover:text-white transition-colors cursor-pointer"
              >
                Manage store
              </button>
            )}
          </div>
        </div>

        <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#a6a6a6]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href="/privacy-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy-policy');
              }}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terms');
              }}
              className="hover:text-white transition-colors"
            >
              Terms &amp; Conditions
            </a>
            <a
              href="/shipping-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/shipping-policy');
              }}
              className="hover:text-white transition-colors"
            >
              Shipping Policy
            </a>
            <a
              href="/refund-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/refund-policy');
              }}
              className="hover:text-white transition-colors"
            >
              Refund Policy
            </a>
          </div>
          <span>Burnstore India</span>
        </div>
      </div>
    </footer>
  );
}
