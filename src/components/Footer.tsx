import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onOpenStory: () => void;
  onOpenShipping: () => void;
  onOpenOrders: () => void;
  onOpenAdmin: () => void;
  isAdmin: boolean;
}

export function Footer({
  onOpenStory,
  onOpenShipping,
  onOpenOrders,
  onOpenAdmin,
  isAdmin,
}: FooterProps) {
  return (
    <footer className="bg-[#090909] text-white border-t border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-5 md:px-[5vw] py-8 sm:py-10 md:py-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
        <div>
          <a href="#top" aria-label="Burnstore home" className="inline-flex items-center">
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
          <button
            type="button"
            onClick={onOpenOrders}
            className="font-ui uppercase text-sm tracking-wider py-1 hover:text-[#fa291b] transition-colors cursor-pointer"
          >
            My orders
          </button>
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
    </footer>
  );
}
