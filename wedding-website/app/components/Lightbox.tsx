'use client';

import { useEffect, useCallback } from 'react';
import styles from './lightbox.module.css';

export interface LightboxPhoto {
  url: string;
  caption?: string;
}

interface LightboxProps {
  photos: LightboxPhoto[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

export default function Lightbox({ photos, currentIndex, onClose, onNavigate }: LightboxProps) {
  const photo = photos[currentIndex];
  const total = photos.length;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < total - 1;

  const goPrev = useCallback(() => {
    if (hasPrev) onNavigate(currentIndex - 1);
  }, [hasPrev, currentIndex, onNavigate]);

  const goNext = useCallback(() => {
    if (hasNext) onNavigate(currentIndex + 1);
  }, [hasNext, currentIndex, onNavigate]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape': onClose(); break;
        case 'ArrowLeft': goPrev(); break;
        case 'ArrowRight': goNext(); break;
      }
    };
    document.addEventListener('keydown', handleKey);
    // Lock body scroll
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [onClose, goPrev, goNext]);

  // Close on backdrop click
  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className={styles.overlay} onClick={handleOverlayClick} role="dialog" aria-modal="true" aria-label="Photo lightbox">
      {/* Counter */}
      <span className={styles.counter}>{currentIndex + 1} / {total}</span>

      {/* Close */}
      <button className={styles.closeBtn} onClick={onClose} aria-label="Close lightbox">×</button>

      {/* Prev */}
      {hasPrev && (
        <button className={styles.prevBtn} onClick={goPrev} aria-label="Previous photo">
          ‹
        </button>
      )}

      {/* Image */}
      <div className={styles.imageContainer}>
        <img
          src={photo.url}
          alt={photo.caption || `Photo ${currentIndex + 1}`}
          className={styles.image}
          draggable={false}
        />
        {photo.caption && <p className={styles.caption}>{photo.caption}</p>}
      </div>

      {/* Next */}
      {hasNext && (
        <button className={styles.nextBtn} onClick={goNext} aria-label="Next photo">
          ›
        </button>
      )}
    </div>
  );
}
