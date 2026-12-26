import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { SmartImage } from './SmartImage';

interface RoomCardGalleryProps {
  images: string[];
  alts: string[];
  fallbackLabel: string;
  onImageClick?: () => void;
  aspectClass?: string;
}

export function RoomCardGallery({
  images,
  alts,
  fallbackLabel,
  onImageClick,
  aspectClass = 'aspect-[4/3]',
}: RoomCardGalleryProps) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const hasMultiple = images.length > 1;
  const safeIndex = Math.min(index, Math.max(0, images.length - 1));

  const goPrev = () => setIndex((prev) => (prev - 1 + images.length) % images.length);
  const goNext = () => setIndex((prev) => (prev + 1) % images.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultiple || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 40) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden bg-[#ECEFF0] select-none`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <button
        type="button"
        onClick={onImageClick}
        className={`block w-full h-full text-left ${onImageClick ? 'cursor-pointer' : 'cursor-default'}`}
        aria-label={onImageClick ? `View and reserve ${fallbackLabel}` : fallbackLabel}
      >
        <SmartImage
          src={images[safeIndex]}
          alt={alts[safeIndex] || fallbackLabel}
          fallbackLabel={fallbackLabel}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </button>

      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Previous photo"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-[2px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Next photo"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-[2px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 to-transparent" />

          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-1.5">
              {images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIndex(i);
                  }}
                  aria-label={`View photo ${i + 1}`}
                  className={`pointer-events-auto h-1.5 rounded-full transition-all cursor-pointer ${
                    i === safeIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/60 hover:bg-white/90'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-medium text-white tabular-nums drop-shadow-xs">
              {safeIndex + 1} / {images.length}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
