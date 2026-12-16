interface BrandLogoProps {
  size?: 'header' | 'footer';
}

export function BrandLogo({ size = 'header' }: BrandLogoProps) {
  const isFooter = size === 'footer';

  return (
    <span
      className={`font-display uppercase tracking-[0.04em] leading-none text-[#f7f6f2] whitespace-nowrap shrink-0 select-none ${
        isFooter ? 'text-[26px] sm:text-[30px] md:text-[34px]' : 'text-[22px] sm:text-[25px] md:text-[28px]'
      }`}
    >
      BURNSTORE
    </span>
  );
}
