import { ShoppingBag } from 'lucide-react';
import { ATTACHED_ASSETS } from '../data/defaultCatalog';

interface HeroProps {
  dropTitle: string;
  onShopDrop: () => void;
}

export function Hero({ dropTitle, onShopDrop }: HeroProps) {
  return (
    <section
      id="top"
      className="relative isolate flex items-end md:items-center min-h-[480px] sm:min-h-[560px] md:min-h-[600px] lg:min-h-[660px] bg-[#0c0c0d] text-white overflow-hidden"
    >
      <img
        src={ATTACHED_ASSETS.hero}
        alt="Burnstore Desi Hip-Hop campaign"
        referrerPolicy="no-referrer"
        className="animate-hero-zoom absolute inset-0 w-full h-full object-cover object-[72%_top] md:object-center -z-20"
      />

      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b0b0c] via-[#0b0b0c]/70 to-transparent md:bg-gradient-to-r md:from-[#0b0b0c]/90 md:via-[#0b0b0c]/55 md:to-transparent"
      />

      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-5 md:px-[5vw] py-9 sm:py-12 md:py-16">
        <div className="max-w-xl">
          <div className="animate-hero-rise font-ui uppercase text-xs sm:text-sm tracking-[0.16em] text-white/90 flex items-center gap-3 mb-3 sm:mb-4">
            <span>{dropTitle}</span>
            <span className="w-8 h-[2px] bg-[#fa291b]" aria-hidden="true" />
            <span>Now live</span>
          </div>

          <h1 className="animate-hero-rise delay-75 font-display uppercase leading-[0.94] text-[52px] sm:text-[78px] md:text-[96px] lg:text-[116px] tracking-tight">
            <span className="block hero-grit-text w-fit pr-2">Wear the</span>
            <img
              src={ATTACHED_ASSETS.culture}
              alt="Culture."
              className="w-[220px] sm:w-[320px] md:w-[390px] lg:w-[460px] -mt-1 -ml-2 sm:-ml-3 mix-blend-screen -rotate-2"
            />
          </h1>

          <p className="animate-hero-rise delay-150 mt-3 sm:mt-4 text-sm sm:text-base md:text-lg text-white/90 max-w-md leading-relaxed text-balance">
            Limited-edition oversized tees, lyric notebooks, and gear for the Desi Hip-Hop scene.
          </p>

          <div className="animate-hero-rise delay-225 mt-5 sm:mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onShopDrop}
              className="group w-full sm:w-auto justify-center font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] active:scale-[0.98] text-white px-7 py-3.5 text-base md:text-lg tracking-wider inline-flex items-center gap-3 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <span>Shop the drop</span>
              <ShoppingBag className="w-5 h-5 transition-transform duration-150 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
