'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { LightboxPhoto } from './Lightbox';
import styles from './GalleryCarousel.module.css';

/**
 * Expanding-strip gallery ("accordion carousel"): all photos sit in one
 * horizontal row at equal widths. Hovering (or focusing) a photo animates it
 * wider — sized to its real aspect ratio so it shows uncropped — while the
 * others compress aside. Clicking opens the full-screen lightbox.
 *
 * On small touch screens the strip becomes a swipeable scroll-snap carousel.
 */
export default function GalleryCarousel({
  photos,
  onOpenLightbox,
}: {
  photos: LightboxPhoto[];
  onOpenLightbox: (index: number) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  // Natural aspect ratio (w/h) per photo, measured on load; 1.5 until known.
  const [ratios, setRatios] = useState<Record<number, number>>({});

  if (photos.length === 0) return null;
  const total = photos.length;

  // Single photo: no accordion, just show it at its own aspect ratio.
  if (total === 1) {
    return (
      <div className={styles.single}>
        <button
          type="button"
          className={styles.singleBtn}
          onClick={() => onOpenLightbox(0)}
          aria-label={photos[0].caption || 'View photo full screen'}
        >
          <Image
            src={photos[0].url}
            alt={photos[0].caption || 'Gallery photo'}
            width={900}
            height={600}
            className={styles.singleImg}
            style={{ width: '100%', height: 'auto' }}
          />
        </button>
        {photos[0].caption && <p className={styles.caption}>{photos[0].caption}</p>}
      </div>
    );
  }

  return (
    <div className={styles.carousel}>
      <div className={styles.strip} onMouseLeave={() => setActive(null)}>
        {photos.map((photo, i) => {
          const isActive = i === active;
          const ar = ratios[i] || 1.5;
          return (
            <button
              key={i}
              type="button"
              className={`${styles.item} ${isActive ? styles.itemActive : ''}`}
              style={{ ['--ar' as string]: ar }}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => onOpenLightbox(i)}
              aria-label={photo.caption || `View photo ${i + 1} full screen`}
            >
              <Image
                src={photo.url}
                alt={photo.caption || `Gallery photo ${i + 1}`}
                fill
                sizes="(max-width: 640px) 85vw, 700px"
                className={styles.img}
                onLoad={e => {
                  const el = e.currentTarget;
                  if (el.naturalWidth && el.naturalHeight) {
                    const r = el.naturalWidth / el.naturalHeight;
                    setRatios(prev => (prev[i] ? prev : { ...prev, [i]: r }));
                  }
                }}
              />
              {isActive && photo.caption && (
                <span className={styles.itemCaption}>{photo.caption}</span>
              )}
              {isActive && (
                <span className={styles.count} aria-hidden="true">{i + 1} / {total}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
