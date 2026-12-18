import { ArrowLeft, Instagram, Mail, MapPin, Phone, Store } from 'lucide-react';

interface ContactPageProps {
  onBackToStore: () => void;
  onOpenShipping: () => void;
  onOpenOrders: () => void;
}

export function ContactPage({
  onBackToStore,
  onOpenShipping,
  onOpenOrders,
}: ContactPageProps) {
  return (
    <section className="w-full px-4 sm:px-6 lg:px-10 py-8 sm:py-12 md:py-16">
      <button
        type="button"
        onClick={onBackToStore}
        className="inline-flex items-center gap-2 font-ui uppercase text-xs sm:text-sm tracking-wider text-[#585855] hover:text-[#fa291b] transition-colors cursor-pointer mb-6 sm:mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to store</span>
      </button>

      <div className="max-w-3xl space-y-8 sm:space-y-10">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display uppercase text-4xl sm:text-5xl md:text-6xl leading-none text-[#0b0b0c]">
              Contact Us
            </h1>
            <span aria-hidden="true" className="flex items-center gap-1.5 ml-1">
              <span className="w-1.5 h-7 md:h-10 bg-[#fa291b] -skew-x-12 block" />
              <span className="w-1.5 h-7 md:h-10 bg-[#fa291b] -skew-x-12 block" />
              <span className="w-1.5 h-7 md:h-10 bg-[#fa291b] -skew-x-12 block" />
            </span>
          </div>
          <p className="mt-3 text-sm sm:text-base text-[#585855] leading-relaxed max-w-xl">
            For order support, sizing help, or store inquiries, reach Burnstore directly using the
            details below.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
          <div className="bg-[#eceae4] border border-[#d4d1c9] p-5 sm:p-6 space-y-2">
            <div className="flex items-center gap-2 font-ui uppercase text-xs tracking-wider text-[#585855]">
              <Store className="w-4 h-4 text-[#fa291b]" />
              <span>Trade name</span>
            </div>
            <div className="font-ui uppercase text-xl sm:text-2xl text-[#0b0b0c]">Burnstore</div>
          </div>

          <div className="bg-[#eceae4] border border-[#d4d1c9] p-5 sm:p-6 space-y-2">
            <div className="flex items-center gap-2 font-ui uppercase text-xs tracking-wider text-[#585855]">
              <Phone className="w-4 h-4 text-[#fa291b]" />
              <span>Phone number</span>
            </div>
            <a
              href="tel:9411514418"
              className="inline-block text-lg sm:text-xl font-bold tabular-nums text-[#0b0b0c] hover:text-[#fa291b] underline underline-offset-4 transition-colors"
            >
              9411514418
            </a>
          </div>

          <div className="bg-[#eceae4] border border-[#d4d1c9] p-5 sm:p-6 space-y-2">
            <div className="flex items-center gap-2 font-ui uppercase text-xs tracking-wider text-[#585855]">
              <Mail className="w-4 h-4 text-[#fa291b]" />
              <span>Email</span>
            </div>
            <a
              href="mailto:burnster1826@gmail.com"
              className="inline-block text-base sm:text-lg font-bold text-[#0b0b0c] hover:text-[#fa291b] underline underline-offset-4 break-all transition-colors"
            >
              burnster1826@gmail.com
            </a>
          </div>

          <div className="bg-[#eceae4] border border-[#d4d1c9] p-5 sm:p-6 space-y-2">
            <div className="flex items-center gap-2 font-ui uppercase text-xs tracking-wider text-[#585855]">
              <MapPin className="w-4 h-4 text-[#fa291b]" />
              <span>Physical address</span>
            </div>
            <div className="text-lg sm:text-xl font-bold text-[#0b0b0c]">India</div>
          </div>

          <div className="bg-[#eceae4] border border-[#d4d1c9] p-5 sm:p-6 space-y-2 sm:col-span-2">
            <div className="flex items-center gap-2 font-ui uppercase text-xs tracking-wider text-[#585855]">
              <Instagram className="w-4 h-4 text-[#fa291b]" />
              <span>Instagram</span>
            </div>
            <a
              href="https://www.instagram.com/burnstore.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-block text-lg sm:text-xl font-bold text-[#0b0b0c] hover:text-[#fa291b] underline underline-offset-4 transition-colors"
            >
              @burnstore.in
            </a>
          </div>
        </div>

        <div className="border-t border-[#cccac2] pt-6 flex flex-wrap items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={onBackToStore}
            className="font-ui uppercase bg-[#fa291b] hover:bg-[#c7190b] text-white px-6 py-3 text-sm tracking-wider transition-colors cursor-pointer"
          >
            Shop the drop
          </button>
          <button
            type="button"
            onClick={onOpenOrders}
            className="font-ui uppercase text-sm tracking-wider underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b] transition-colors cursor-pointer"
          >
            My orders
          </button>
          <button
            type="button"
            onClick={onOpenShipping}
            className="font-ui uppercase text-sm tracking-wider underline underline-offset-4 text-[#0b0b0c] hover:text-[#fa291b] transition-colors cursor-pointer"
          >
            Shipping &amp; returns
          </button>
        </div>
      </div>
    </section>
  );
}
