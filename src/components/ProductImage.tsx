import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import {
  FIRESTORE_IMG_PREFIX,
  getCachedProductImage,
  resolveProductImageUrl,
} from '../lib/storeService';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = '' }: ProductImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() => getCachedProductImage(src));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const immediate = getCachedProductImage(src);
    if (immediate !== null) {
      setResolvedSrc(immediate);
      return;
    }

    if (!src.startsWith(FIRESTORE_IMG_PREFIX)) {
      setResolvedSrc(src);
      return;
    }

    let cancelled = false;
    setResolvedSrc(null);
    void resolveProductImageUrl(src).then((url) => {
      if (cancelled) return;
      if (url) {
        setResolvedSrc(url);
      } else {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (failed) {
    return (
      <div
        aria-label={alt}
        className={`flex items-center justify-center bg-[#dfddd6] text-[#585855] ${className}`}
      >
        <ImageOff className="w-6 h-6" />
      </div>
    );
  }

  if (!resolvedSrc) {
    return <div aria-hidden="true" className={`bg-[#dfddd6] animate-pulse ${className}`} />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
