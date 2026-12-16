const TAPE_ITEMS = [
  'Desi Hip-Hop',
  'Limited Drops',
  'Free shipping on ₹999+',
  'Made in India',
  'No restocks',
];

function StarGlyph() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="w-4 h-4 fill-current shrink-0"
    >
      <path d="M10 0h4v7l5-5 3 3-5 5h7v4h-7l5 5-3 3-5-5v7h-4v-7l-5 5-3-3 5-5H0v-4h7L2 5l3-3 5 5Z" />
    </svg>
  );
}

export function CultureTicker() {
  return (
    <div className="bg-[#fa291b] text-[#0b0b0c] overflow-hidden border-y border-black/10">
      <div className="animate-marquee">
        {[0, 1].map((dup) => (
          <div
            key={dup}
            aria-hidden={dup === 1}
            className="flex items-center justify-around gap-8 md:gap-12 px-6 min-w-[100vw] h-10 md:h-12 font-display uppercase text-sm md:text-lg tracking-wider whitespace-nowrap"
          >
            {TAPE_ITEMS.map((item) => (
              <span key={`${dup}-${item}`} className="inline-flex items-center gap-6">
                <StarGlyph />
                <span>{item}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
